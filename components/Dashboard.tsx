"use client";

import {
  ReactNode,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { Tracker, dateKey } from "@/lib/tracker";
import {
  planOf,
  stepsOn,
  weekdayOf,
  WEEKDAY,
  WEEKDAY_LONG,
  addDays,
  refTitle,
  weekOf,
  weekStatus,
  leftovers,
  leftoverDays,
  type DayPlan,
  type PlanIcon,
} from "@/lib/plan";
import { dayRun, history, runWords, stepRun } from "@/lib/habits";
import { goalUnits, readingTarget } from "@/lib/weekStats";
import { macroTotalsByDate } from "@/lib/model";
import { usePending } from "./ActionButton";
import { SleepForm, hoursText, litres, usualSleep } from "./QuickAdd";
import { Modal } from "./Modal";
import { PlanGlyph, toneOf } from "./plan/bits";
import { FocusCard, PlanWelcome } from "./plan/PlanCard";
import { Check, ChevronDown, ChevronRight, Minus, Moonlight, Plus, X as Close } from "./icons";
import type { Tone } from "./sections";

/**
 * Today as a dashboard: the routine on top, its habits as a track across
 * the card that fills as they're kept, Done for the next one and Open for
 * the whole list; then a tile per page, two to a row, each with its one
 * figure and the line that explains it. A tile opens its page.
 */
export function Dashboard({ tracker }: { tracker: Tracker }) {
  const s = tracker.state!;
  const today = dateKey();
  const plan = planOf(s);
  const planned = plan && plan.steps.length > 0 ? plan : null;
  const steps = planned ? stepsOn(s, planned, today) : [];
  return (
    <div className="dashboard">
      <div className="dashboard__routine">
        <RoutineHero tracker={tracker} />
      </div>
      {/* On an iPad the day's habits stand beside the tiles, always open. */}
      {planned && steps.length > 0 && (
        <section className="dashboard__habits" aria-label="Today's habits">
          <div className="panel-head">
            <h2 className="panel-head__title">Today&rsquo;s habits</h2>
            <div className="panel-head__side">
              <Link href="/plan" className="text-action">
                Edit plan
              </Link>
            </div>
          </div>
          <HabitList tracker={tracker} plan={planned} />
        </section>
      )}
      <div className="dash-tiles">
        {planned && <WeekTile tracker={tracker} plan={planned} />}
        <FoodTodayTile tracker={tracker} />
        <SleepTile tracker={tracker} />
        <WorkoutTodayTile tracker={tracker} />
        <WeightTodayTile tracker={tracker} />
        <ReadTodayTile tracker={tracker} />
        <LearningTodayTile tracker={tracker} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- routine */

/** The activity alone: "Course · Module" reads as the course. */
const activityName = (t: string) => t.split(" · ")[0].trim() || t;

/**
 * Today's habits as rows: what's left first in the plan's order, kept ones
 * after, muted. Each has what it is today and its run, and a tick; the name
 * goes to the Routine page, where each opens into its actions. `onTicked`
 * runs after a tick lands (the phone's card closes itself then).
 */
function HabitList({
  tracker,
  plan,
  onTicked,
}: {
  tracker: Tracker;
  plan: DayPlan;
  onTicked?: (stepId: string) => void;
}) {
  const s = tracker.state!;
  const today = dateKey();
  const steps = stepsOn(s, plan, today).sort(
    (a, b) => Number(a.done) - Number(b.done),
  );
  const h = useMemo(() => history(s, plan, today), [s, plan, today]);
  const { pending, run } = usePending();
  return (
    <ul className="habit-list">
      {steps.map((x) => {
        const streak = stepRun(h, x.step.id);
        const what = refTitle(s, x.ref);
        return (
          <li
            key={x.step.id}
            className={"habit-list__row" + (x.done ? " is-done" : "")}
          >
            <Link href="/routine" className="habit-list__open">
              <span
                className={`habit-list__tile tone-${toneOf(x.icon)}`}
                aria-hidden
              >
                <PlanGlyph icon={x.icon} />
              </span>
              <span className="habit-list__text">
                <span className="habit-list__name">{x.name}</span>
                <span className="habit-list__sub">
                  {[
                    what ? activityName(what) : null,
                    streak > 0 ? runWords(streak) : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </span>
            </Link>
            <button
              type="button"
              role="checkbox"
              aria-checked={x.done}
              aria-label={`${x.name}, done today`}
              className={"check" + (x.done ? " check--on" : "")}
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  const ok = await tracker.togglePlanStep(today, x.step.id);
                  if (!x.done) onTicked?.(x.step.id);
                  return ok;
                })
              }
            >
              <span className="check__ring">
                {x.done && <Check className="h-4 w-4" aria-hidden />}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The routine: today's count and run, and the habits as round icons of one
 * size on a track, in the plan's order. A kept habit turns white where it
 * stands, its tick popping in; nothing moves. The next one's icon is
 * brighter. On a phone the track opens into today's habits; ticking one
 * closes it again.
 */
function RoutineHero({ tracker }: { tracker: Tracker }) {
  const s = tracker.state!;
  const today = dateKey();
  const plan = planOf(s);
  const planned = plan && plan.steps.length > 0 ? plan : null;
  const steps = planned ? stepsOn(s, planned, today) : [];
  const h = useMemo(
    () => (planned ? history(s, planned, today) : []),
    [s, planned, today],
  );
  const [open, setOpen] = useState(false);
  const slots = useRef(new Map<string, HTMLSpanElement>());
  // Habits kept since the last render: only these get the tick's pop.
  const keptBefore = useRef<Set<string> | null>(null);
  const trackKey = steps.map((x) => `${x.step.id}:${x.done ? 1 : 0}`).join(",");
  useLayoutEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // A habit just kept: its tick pops in.
    const kept = new Set(steps.filter((x) => x.done).map((x) => x.step.id));
    if (keptBefore.current && !reduce)
      kept.forEach((id) => {
        if (keptBefore.current!.has(id)) return;
        slots.current
          .get(id)
          ?.querySelector("svg")
          ?.animate(
            [
              { opacity: 0, transform: "scale(0.4)" },
              { opacity: 1, transform: "scale(1)" },
            ],
            { duration: 360, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
          );
      });
    keptBefore.current = kept;
  }, [trackKey]);
  if (s.activeFocus) return <FocusCard tracker={tracker} plan={planned} />;
  if (!planned) return <PlanWelcome />;

  const n = steps.length;
  const done = steps.filter((x) => x.done).length;
  const next = steps.find((x) => !x.done);
  const streak = dayRun(h);
  let nextDay = addDays(today, 1);
  for (let i = 0; i < 7 && !planned.days.includes(weekdayOf(nextDay)); i++)
    nextDay = addDays(nextDay, 1);

  return (
    <section
      className={"momentum dash-routine" + (open ? " is-open" : "")}
      aria-label="Routine"
    >
      <div className="momentum__head">
        <p className="eyebrow">{n ? "Routine" : "Rest day"}</p>
        {next ? (
          <span className="plan-card__next">
            Next: <span className="momentum__next-name">{next.name}</span>
          </span>
        ) : n ? (
          <span className="momentum__badge">
            <Check aria-hidden />
            All kept
          </span>
        ) : (
          <Link href="/routine" className="plan-card__next">
            Routine
          </Link>
        )}
      </div>
      <p className="momentum__count">
        {n ? (
          <>
            <span className="font-mono-n momentum__headline">{`${done} of ${n}`}</span>
            <span className="momentum__detail">
              habits
              {streak > 0
                ? `, ${streak} day${streak === 1 ? "" : "s"} in a row`
                : ""}
            </span>
          </>
        ) : (
          <span className="momentum__detail habit-card__rest">
            Back on {WEEKDAY_LONG[weekdayOf(nextDay)]}. A rest day never breaks
            a run.
          </span>
        )}
      </p>
      {n > 0 && (
        <button
          type="button"
          className="habit-track"
          aria-expanded={open}
          aria-label={`${done} of ${n} habits kept. ${open ? "Hide" : "Show"} today's habits`}
          onClick={() => setOpen((v) => !v)}
        >
          <span className="habit-track__rail">
            {steps.map((x) => (
              <span
                key={x.step.id}
                ref={(el) => {
                  if (el) slots.current.set(x.step.id, el);
                  else slots.current.delete(x.step.id);
                }}
                className="habit-track__slot"
                title={x.name}
                aria-hidden
              >
                <span
                  className={
                    "habit-track__dot" +
                    (x.done ? " is-done" : x === next ? " is-next" : "")
                  }
                >
                  {x.done ? <Check /> : <PlanGlyph icon={x.icon} />}
                </span>
              </span>
            ))}
          </span>
          <ChevronDown className="habit-track__chev" aria-hidden />
        </button>
      )}
      <LeftoverFold tracker={tracker} plan={planned} />
      {open && n > 0 && (
        <div className="dash-routine__list">
          <HabitList
            tracker={tracker}
            plan={planned}
            onTicked={() => setOpen(false)}
          />
        </div>
      )}
    </section>
  );
}

/**
 * What's left from this week's earlier plan days, folded to one line under
 * the track: opened, a row each with its day and a tick that marks it kept
 * on that day, so it leaves the list. Gone when nothing's left.
 */
function LeftoverFold({ tracker, plan }: { tracker: Tracker; plan: DayPlan }) {
  const s = tracker.state!;
  const list = leftovers(s, plan);
  const [open, setOpen] = useState(false);
  const { pending, run } = usePending();
  if (!list.length) return null;
  const ordered = [...list].sort((a, b) => a.day.localeCompare(b.day));
  return (
    <div className={"dash-left" + (open ? " is-open" : "")}>
      <button
        type="button"
        className="dash-left__head"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="dash-left__count font-mono-n">{list.length}</span>
        <span className="dash-left__text">
          left from earlier{" "}
          <span className="dash-left__days">
            {leftoverDays(list.map((l) => l.day))}
          </span>
        </span>
        <ChevronDown className="dash-left__chev" aria-hidden />
      </button>
      {open && (
        <ul className="habit-list dash-left__list">
          {ordered.map((l) => {
            const what = refTitle(s, l.x.ref);
            const dayName = WEEKDAY[weekdayOf(l.day)];
            return (
              <li key={l.day + l.x.step.id} className="habit-list__row">
                <span className="dash-left__day">{dayName}</span>
                <Link href="/routine#leftovers" className="habit-list__open">
                  <span
                    className={`habit-list__tile tone-${toneOf(l.x.icon)}`}
                    aria-hidden
                  >
                    <PlanGlyph icon={l.x.icon} />
                  </span>
                  <span className="habit-list__text">
                    <span className="habit-list__name">{l.x.name}</span>
                    {what && (
                      <span className="habit-list__sub">
                        {activityName(what)}
                      </span>
                    )}
                  </span>
                </Link>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={false}
                  aria-label={`${l.x.name}, done on ${WEEKDAY_LONG[weekdayOf(l.day)]}`}
                  className="check"
                  disabled={pending}
                  onClick={() =>
                    void run(() => tracker.togglePlanStep(l.day, l.x.step.id))
                  }
                >
                  <span className="check__ring" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- tiles */

/** A change from last week: green when it's the way you want, red when not, grey when neither. */
type Delta = { text: string; up: boolean; good: boolean | null };

function DeltaChip({ d }: { d: Delta }) {
  return (
    <span className={"dash-delta" + (d.good == null ? "" : d.good ? " is-good" : " is-bad")}>
      <span aria-hidden>{d.up ? "\u2191" : "\u2193"}</span>
      <span className="sr-only">{d.up ? "up" : "down"} </span>
      {d.text}
      <span className="sr-only"> on last week</span>
    </span>
  );
}

function Tile({
  href,
  icon,
  label,
  figure,
  unit,
  line,
  badge,
  wide,
  fill,
  tone,
  delta,
  figureNote,
  beside,
  children,
}: {
  /** The last tile of an odd row: spans the row while tiles go two across. */
  fill?: boolean;
  /** The area's colour: its icon chip, label, bars and badge. */
  tone?: Tone;
  href: string;
  icon: ReactNode;
  label: string;
  figure: ReactNode;
  unit?: string;
  line?: ReactNode;
  badge?: string;
  /** The change from last week, in the badge's place. */
  delta?: Delta;
  /** Under the figure: what it covers, "Mon–Thu". */
  figureNote?: string;
  /** Last week's figure, small beside this week's. */
  beside?: { value: ReactNode; label: string };
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={
        "dash-tile" +
        (wide ? " is-wide" : "") +
        (fill ? " is-fill" : "") +
        (tone ? ` tone-${tone}` : "")
      }
    >
      <span className="dash-tile__head">
        <span className="dash-tile__label">
          <span className="dash-tile__icon" aria-hidden>
            {icon}
          </span>
          {label}
        </span>
        {delta ? (
          <DeltaChip d={delta} />
        ) : badge ? (
          <span className="dash-tile__badge">{badge}</span>
        ) : (
          <ChevronRight className="dash-tile__chev" aria-hidden />
        )}
      </span>
      {beside ? (
        <span className="dash-pair">
          <span className="dash-pair__now">
            <span className="dash-tile__figure">
              <span className="dash-tile__value">{figure}</span>
              {unit && <span className="dash-tile__unit">{unit}</span>}
            </span>
            {figureNote && <span className="dash-pair__note">{figureNote}</span>}
          </span>
          <span className="dash-pair__before">
            <span className="dash-pair__value">{beside.value}</span>
            <span className="dash-pair__note">{beside.label}</span>
          </span>
        </span>
      ) : (
        <span className="dash-tile__figure">
          <span className="dash-tile__value">{figure}</span>
          {unit && <span className="dash-tile__unit">{unit}</span>}
        </span>
      )}
      {line && <span className="dash-tile__line">{line}</span>}
      {children}
    </Link>
  );
}

/**
 * This week, a line per plan day: a segment per habit, white where it was
 * kept, and the day's count at the end; today's name bright. Opens the Week page.
 */
function WeekTile({ tracker, plan }: { tracker: Tracker; plan: DayPlan }) {
  const s = tracker.state!;
  const today = dateKey();
  const days = weekStatus(s, plan, weekOf(today));
  const planned = days.filter((d) => d.planned);
  const now = days.find((d) => d.day === today);
  const short = (d: string) => WEEKDAY[weekdayOf(d)];
  return (
    <Link href="/week" className="dash-tile is-wide dash-week tone-habit">
      <span className="dash-tile__head">
        <span className="dash-tile__label">
          <span className="dash-tile__icon" aria-hidden>
            <PlanGlyph icon="task" />
          </span>
          This week
        </span>
        <span className="dash-week__today">
          {now?.planned
            ? `${short(today)}, ${now.done} of ${now.total}`
            : "Rest day"}
        </span>
      </span>
      <ol className="dash-week__days">
        {planned.map((d) => (
          <li
            key={d.day}
            className={
              "dash-week__day" +
              (d.day === today ? " is-today" : "") +
              (d.day > today ? " is-ahead" : "")
            }
          >
            <span className="dash-week__name">{short(d.day)}</span>
            <span className="dash-week__segs" aria-hidden>
              {Array.from({ length: d.total }, (_, k) => (
                <span
                  key={k}
                  className={"dash-week__seg" + (k < d.done ? " is-done" : "")}
                />
              ))}
            </span>
            <span className="dash-week__count">
              {d.done}/{d.total}
              <span className="sr-only"> habits kept</span>
            </span>
          </li>
        ))}
      </ol>
    </Link>
  );
}

/* ---------------------------------------------------- today's numbers */

const meter = (v: number, of: number) => (
  <span className="dash-tile__meter" aria-hidden>
    <span style={{ inlineSize: `${Math.min(100, of > 0 ? (v / of) * 100 : 0)}%` }} />
  </span>
);

/**
 * Today's food as one wide card: kcal eaten large with protein beside it,
 * how much of the budget is left, and the bar split by meal, a shade of the
 * food colour each, with each meal's kcal under it.
 */
function FoodTodayTile({ tracker }: { tracker: Tracker }) {
  const s = tracker.state!;
  const day = dateKey();
  const eaten = s.calories.filter((c) => c.date === day);
  const kcal = eaten.reduce((a, c) => a + c.kcal, 0);
  const budget = s.calorieBudget;
  const macros = macroTotalsByDate(s.macros)[day];
  const protein = Math.round(macros?.protein ?? 0);
  const fiber = Math.round(macros?.fiber ?? 0);
  // Protein and fibre as two tubes beside the kcal, filling towards their
  // targets; each shows once it has a target or something logged.
  const tubes = [
    { key: "protein", label: "Protein", g: protein, target: s.proteinTarget },
    { key: "fibre", label: "Fibre", g: fiber, target: s.fiberTarget },
  ].filter((t) => t.target || t.g > 0);
  // Meals in the order their tags are kept; untagged entries last, as Other.
  const meals = [...s.mealTags.map((t) => ({ id: t.id, name: t.name })), { id: "", name: "Other" }]
    .map((m) => ({ ...m, kcal: eaten.filter((c) => (c.tagId && s.mealTags.some((t) => t.id === c.tagId) ? c.tagId : "") === m.id).reduce((a, c) => a + c.kcal, 0) }))
    .filter((m) => m.kcal > 0);
  const scale = Math.max(budget ?? 0, kcal) || 1;
  const left = budget ? budget - kcal : 0;
  return (
    <div className="dash-tile is-wide dash-food tone-food">
      <Link href="/nutrition" className="dash-food__link">
      <span className="dash-food__main">
      <span className="dash-tile__head">
        <span className="dash-tile__label">
          <span className="dash-tile__icon" aria-hidden>
            <PlanGlyph icon="target" />
          </span>
          Eaten today
        </span>
        <span className="dash-food__left">
          {budget ? (left >= 0 ? `${left.toLocaleString()} left of ${budget.toLocaleString()}` : `${(-left).toLocaleString()} over ${budget.toLocaleString()}`) : kcal ? "No budget set" : "Nothing logged yet"}
        </span>
      </span>
      <span className="dash-tile__figure">
        <span className="dash-tile__value">{kcal.toLocaleString()}</span>
        <span className="dash-tile__unit">kcal</span>
      </span>
      <span className="dash-food__bar" role="img" aria-label={meals.map((m) => `${m.name} ${m.kcal} kcal`).join(", ") || "Nothing eaten yet"}>
        {meals.map((m, i) => (
          <span key={m.id || "other"} style={{ inlineSize: `${(m.kcal / scale) * 100}%`, opacity: 1 - (i % 3) * 0.28 }} />
        ))}
      </span>
      {meals.length > 0 && (
        <span className="dash-food__meals">
          {meals.map((m, i) => (
            <span key={m.id || "other"}>
              <span className="dash-food__dot" style={{ opacity: 1 - (i % 3) * 0.28 }} aria-hidden />
              {m.name} <span className="font-mono-n">{m.kcal.toLocaleString()}</span>
            </span>
          ))}
        </span>
      )}
      </span>
      {tubes.length > 0 && (
        <span className="dash-food__tubes">
          {tubes.map((t) => (
            <span key={t.key} className="dash-tube" role="img" aria-label={`${t.label}: ${t.g} g${t.target ? ` of ${t.target} g` : ""}`}>
              <span className={"dash-tube__glass" + (t.key === "fibre" ? " is-light" : "")} aria-hidden>
                <span style={{ blockSize: `${t.target ? Math.min(100, (t.g / t.target) * 100) : 0}%` }} />
              </span>
              <span className="dash-tube__figure">
                <span className="font-mono-n">{t.g}</span>
                {t.target ? <span className="dash-tube__of">/{t.target}g</span> : <span className="dash-tube__of">g</span>}
              </span>
              <span className="dash-tube__label">{t.label}</span>
            </span>
          ))}
        </span>
      )}
      </Link>
      <WaterStrip tracker={tracker} />
    </div>
  );
}

/**
 * Water under the meals: a little glass whose wave rises with today's
 * litres towards the target, how much and when the last was, and + 250
 * to log a glass without leaving Today.
 */
function WaterStrip({ tracker }: { tracker: Tracker }) {
  const s = tracker.state!;
  const day = dateKey();
  const today = (s.water ?? []).filter((w) => w.date === day);
  const ml = today.reduce((a, w) => a + w.ml, 0);
  const target = s.waterTarget;
  const last = today.reduce((a, w) => Math.max(a, w.at), 0);
  const at = last ? clock(last) : null;
  const { pending, run } = usePending();
  const [open, setOpen] = useState(false);
  return (
    <div className="dash-water">
      <button type="button" className="dash-water__open" onClick={() => setOpen(true)} aria-label={target ? `Water: ${litres(ml)} of ${litres(target)} litres; open` : "Water: set a daily goal"}>
        <WaterGlass ml={ml} target={target} />
        <span className="dash-water__text">
          <span className="dash-water__label">Water</span>
          <span className="dash-water__figure">
            <span className="font-mono-n">{litres(ml)}</span>
            <span className="dash-water__of">
              {target ? ` of ${litres(target)} L` : " L"}
              {at ? ` \u00b7 last at ${at}` : ""}
            </span>
          </span>
          {!target && <span className="dash-water__set">Set a daily goal</span>}
        </span>
      </button>
      <button type="button" className="dash-water__add" disabled={pending} onClick={() => void run(() => tracker.addWater(250))} aria-label="Log 250 ml of water">
        + 250
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Water">
        {open && <WaterSheet tracker={tracker} />}
      </Modal>
    </div>
  );
}

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** A glass whose water rises in proportion to what's logged of the goal; empty without a goal. */
function WaterGlass({ ml, target, big }: { ml: number; target?: number; big?: boolean }) {
  const f = target ? Math.min(1, ml / target) : 0;
  // Empty, the wave sits below the glass; full, even its troughs clear the
  // rim (the wave dips about 7 below its top), so the glass is filled solid.
  return (
    <svg className={"dash-water__glass" + (big ? " is-big" : "")} viewBox="0 0 40 56" aria-hidden>
      <g style={{ transform: `translateY(${56 - 64 * f}px)` }}>
        <path d="M0 4 q10 -5 20 0 t20 0 V80 H0z" />
      </g>
    </svg>
  );
}

/**
 * Water for today, opened from the strip: the glass large with how much of
 * the goal is drunk, the daily goal to set, a glass in one tap, and today's
 * drinks, each removable.
 */
function WaterSheet({ tracker }: { tracker: Tracker }) {
  const s = tracker.state!;
  const day = dateKey();
  const today = (s.water ?? []).filter((w) => w.date === day).sort((a, b) => b.at - a.at);
  const ml = today.reduce((a, w) => a + w.ml, 0);
  const target = s.waterTarget;
  const step = 250;
  return (
    <div className="water-sheet tone-food">
      <div className="water-sheet__top">
        <WaterGlass ml={ml} target={target} big />
        <div>
          <div className="water-sheet__figure">
            <span className="font-mono-n">{litres(ml)}</span> <span className="dash-water__of">{target ? `of ${litres(target)} L` : "L today"}</span>
          </div>
          <div className="dash-water__of">{target ? (ml >= target ? "Goal reached" : `${litres(target - ml)} L to go, ${Math.round((ml / target) * 100)}%`) : "Set a goal to fill the glass"}</div>
        </div>
      </div>
      <div className="water-sheet__goal">
        <span>Daily goal</span>
        <span className="settings-stepper" role="group" aria-label="Daily water goal">
          <button type="button" aria-label="Less water goal" disabled={!target} onClick={() => void tracker.setWaterTarget(target && target - step > 0 ? target - step : null)}>
            <Minus aria-hidden />
          </button>
          <span className="settings-stepper__value font-mono-n" aria-live="polite">
            {target ? `${litres(target)} L` : "Not set"}
          </span>
          <button type="button" aria-label="More water goal" onClick={() => void tracker.setWaterTarget(target ? target + step : 2500)}>
            <Plus aria-hidden />
          </button>
        </span>
      </div>
      <div className="quick__sizes" role="group" aria-label="Log a drink">
        {[150, 250, 500, 750].map((v) => (
          <button key={v} type="button" className="quick__size" onClick={() => void tracker.addWater(v)}>
            + {v}
          </button>
        ))}
      </div>
      {today.length > 0 && (
        <ul className="water-sheet__list">
          {today.map((w) => (
            <li key={w.id}>
              <span className="font-mono-n">{clock(w.at)}</span>
              <span className="flex-1">{w.ml} ml</span>
              <button type="button" className="water-sheet__remove" onClick={() => void tracker.removeWaterEntry(w.id)} aria-label={`Remove ${w.ml} ml at ${clock(w.at)}`}>
                <Close aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A clock time as minutes along the night line, 21:00 to 09:00, as 0 to 1. */
const onNight = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return Math.min(1, Math.max(0, (((h * 60 + m - 21 * 60) + 1440) % 1440) / 720));
};

/**
 * Last night: hours and minutes slept, bed and wake times, and the night as
 * a bar on a 21:00 to 09:00 line with the usual bedtime dashed. A tap opens
 * the sleep log, to log it or change it.
 */
function SleepTile({ tracker }: { tracker: Tracker }) {
  const s = tracker.state!;
  const [open, setOpen] = useState(false);
  const night = (s.sleep ?? []).find((e) => e.date === dateKey());
  const usual = usualSleep(s);
  const target = s.sleepTarget;
  const a = night ? onNight(night.bed) : 0;
  const b = night ? onNight(night.wake) : 0;
  return (
    <>
      <button type="button" className="dash-tile is-wide dash-sleep tone-body" onClick={() => setOpen(true)} aria-label={night ? `Sleep last night: ${hoursText(night.minutes)}, change it` : "Log last night's sleep"}>
        <span className="dash-tile__head">
          <span className="dash-tile__label">
            <span className="dash-tile__icon" aria-hidden>
              <Moonlight />
            </span>
            Sleep, last night
          </span>
          {target ? <span className="dash-food__left">target {target} h</span> : null}
        </span>
        <span className="dash-sleep__figures">
          <span className="dash-tile__figure">
            {night ? (
              <>
                <span className="dash-tile__value">{Math.floor(night.minutes / 60)}</span>
                <span className="dash-tile__unit">h</span>
                {night.minutes % 60 ? (
                  <>
                    <span className="dash-tile__value">{night.minutes % 60}</span>
                    <span className="dash-tile__unit">min</span>
                  </>
                ) : null}
              </>
            ) : (
              <span className="dash-tile__value">–</span>
            )}
          </span>
          <span className="dash-sleep__times">{night ? `${night.bed} \u2192 ${night.wake}` : "Tap to log it"}</span>
        </span>
        <span className="dash-sleep__line" aria-hidden>
          {night && b > a && <span className="dash-sleep__night" style={{ insetInlineStart: `${a * 100}%`, inlineSize: `${(b - a) * 100}%` }} />}
          {(s.sleep ?? []).length > 1 && <span className="dash-sleep__usual" style={{ insetInlineStart: `${onNight(usual.bed) * 100}%` }} />}
        </span>
        <span className="dash-sleep__hours" aria-hidden>
          {["21", "00", "03", "06", "09"].map((h) => (
            <span key={h}>{h}</span>
          ))}
        </span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Sleep">
        {open && <SleepForm tracker={tracker} onDone={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

/** Today's workout: its minutes and volume, a segment per exercise; under way; or none yet. */
function WorkoutTodayTile({ tracker }: { tracker: Tracker }) {
  const s = tracker.state!;
  const day = dateKey();
  const done = s.workoutSessions.filter((x) => x.date === day);
  const last = done[done.length - 1];
  const live = s.activeWorkout;
  const kg = done.reduce((a, x) => a + (x.total || 0), 0);
  const min = done.reduce((a, x) => a + (x.minutes || 0), 0);
  const exercises = done.reduce((a, x) => a + (x.exercises?.length ?? 0), 0);
  return (
    <Tile
      tone="fit"
      href="/fitness?view=training"
      icon={<PlanGlyph icon="gym" />}
      label="Workout"
      figure={live ? "Going" : last ? (min ? min : "Done") : "–"}
      unit={!live && last && min ? "min" : undefined}
      line={
        live
          ? `${live.name}, under way`
          : last
            ? [done.length > 1 ? `${done.length} workouts` : last.name, kg ? `${Math.round(kg).toLocaleString()} kg` : null].filter(Boolean).join(" \u00b7 ")
            : "None yet today"
      }
    >
      {exercises > 0 && !live && (
        <span className="dash-segs" aria-hidden>
          {Array.from({ length: exercises }, (_, i) => (
            <span key={i} />
          ))}
        </span>
      )}
    </Tile>
  );
}

/** Pages read today against the pages a day the open tracks ask for. */
function ReadTodayTile({ tracker }: { tracker: Tracker }) {
  const s = tracker.state!;
  const day = dateKey();
  const pages = s.readingSessions.filter((x) => x.date === day).reduce((a, x) => a + Math.max(0, x.pages), 0);
  const target = readingTarget(s);
  const lastRead = s.readingSessions.filter((x) => x.date === day).slice(-1)[0];
  const book = lastRead ? s.books.find((b) => b.id === lastRead.bookId) : s.books.find((b) => b.status === "active");
  return (
    <Tile
      tone="read"
      href="/education"
      icon={<PlanGlyph icon="book" />}
      label="Read"
      figure={pages}
      unit={target ? `of ${target} pages` : pages === 1 ? "page" : "pages"}
      line={book ? book.title : pages ? "today" : "Nothing read yet"}
    >
      {target ? meter(pages, target) : null}
    </Tile>
  );
}

/** Learning steps counted today, and the last one's goal. */
function LearningTodayTile({ tracker }: { tracker: Tracker }) {
  const s = tracker.state!;
  const day = dateKey();
  const log = (s.learningLog ?? []).filter((e) => e.date === day).sort((a, b) => a.at - b.at);
  const n = log.reduce((a, e) => a + (e.amount || 1), 0);
  const last = log[log.length - 1];
  const goal = last ? s.goals.find((g) => g.id === last.goalId) : undefined;
  const title = goal ? goal.title.split(" \u00b7 ").slice(-1)[0] : "";
  const u = goal ? goalUnits(goal) : null;
  return (
    <Tile
      tone="learn"
      href="/education"
      icon={<PlanGlyph icon="learn" />}
      label="Learning"
      figure={n}
      unit={n === 1 ? "step" : "steps"}
      line={title || "None yet today"}
    >
      {u && u.total > 0 ? meter(u.done, u.total) : null}
    </Tile>
  );
}

/** This morning's weigh-in, if there is one today. */
function WeightTodayTile({ tracker }: { tracker: Tracker }) {
  const s = tracker.state!;
  const day = dateKey();
  const w = [...s.weights].reverse().find((x) => x.date === day);
  return (
    <Tile
      tone="body"
      href="/fitness?view=weight"
      icon={<PlanGlyph icon="target" />}
      label="Weight"
      figure={w ? w.kg.toFixed(1) : "–"}
      unit="kg"
      line={w ? "Weighed today" : "Not weighed yet today"}
    />
  );
}
