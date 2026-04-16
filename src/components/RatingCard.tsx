import { Rating } from "@/lib/types";

const GRADE_COLORS: Record<Rating["grade"], string> = {
  "A+": "text-emerald-600 dark:text-emerald-400",
  A: "text-emerald-600 dark:text-emerald-400",
  B: "text-lime-600 dark:text-lime-400",
  C: "text-amber-600 dark:text-amber-400",
  D: "text-orange-600 dark:text-orange-400",
  F: "text-red-600 dark:text-red-400",
};

const SUB_LABELS: Record<keyof Rating["breakdown"], string> = {
  engagement: "Engagement (35%)",
  consistency: "Consistency (15%)",
  reach: "Reach (15%)",
  conversation: "Conversation (15%)",
  organicContent: "Organic Content (20%)",
};

function ScoreBar({ value }: { value: number }) {
  const color =
    value >= 80
      ? "bg-emerald-500"
      : value >= 60
        ? "bg-lime-500"
        : value >= 40
          ? "bg-amber-500"
          : "bg-red-500";
  return (
    <div className="h-2 w-full bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
      <div
        className={`h-full ${color} rounded-full`}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export default function RatingCard({ rating }: { rating: Rating }) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            Account Rating
          </p>
          <p className="text-4xl font-bold mt-1">
            {rating.score}
            <span className="text-base text-gray-400 dark:text-gray-500 font-normal">
              {" "}
              / 100
            </span>
          </p>
        </div>
        <div className={`text-6xl font-bold ${GRADE_COLORS[rating.grade]}`}>
          {rating.grade}
        </div>
      </div>

      <div className="space-y-3">
        {(Object.keys(SUB_LABELS) as (keyof Rating["breakdown"])[]).map((key) => (
          <div key={key}>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-gray-600 dark:text-gray-400">{SUB_LABELS[key]}</span>
              <span className="font-medium">{rating.breakdown[key]}</span>
            </div>
            <ScoreBar value={rating.breakdown[key]} />
          </div>
        ))}
      </div>

      {rating.notes.length > 0 && (
        <ul className="mt-5 space-y-1 text-xs text-gray-600 dark:text-gray-400">
          {rating.notes.map((note, i) => (
            <li key={i}>• {note}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
