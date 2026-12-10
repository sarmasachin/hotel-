import type { Diet } from "@/lib/demo-menu";

const mark: Record<Diet, { box: string; dot: string; label: string }> = {
  veg: { box: "border-green-700", dot: "bg-green-700", label: "Veg" },
  nonveg: { box: "border-red-700", dot: "bg-red-700", label: "Non-veg" },
  egg: { box: "border-amber-600", dot: "bg-amber-500", label: "Egg" },
};

export function DietMark({ diet }: { diet: Diet }) {
  const style = mark[diet];
  return (
    <span className="inline-flex shrink-0 items-center" title={style.label}>
      <span
        className={`inline-flex h-4 w-4 items-center justify-center rounded-[3px] border-2 ${style.box}`}
        aria-hidden
      >
        <span className={`h-2 w-2 rounded-full ${style.dot}`} />
      </span>
      <span className="sr-only">{style.label}</span>
    </span>
  );
}
