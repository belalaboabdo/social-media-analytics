"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Platform } from "@/lib/types";

export default function SearchBar({
  defaultUsername = "",
  defaultPlatform = "both" as Platform | "both",
}) {
  const [username, setUsername] = useState(defaultUsername);
  const [platform, setPlatform] = useState<Platform | "both">(defaultPlatform);
  const router = useRouter();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = username.trim();
    if (!trimmed) return;
    router.push(`/results?username=${encodeURIComponent(trimmed)}&platform=${platform}`);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-xl mx-auto">
      <div className="flex flex-col gap-4">
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-lg">@</span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Enter username"
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-foreground text-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        <div className="flex gap-2 justify-center">
          {(["instagram", "tiktok", "both"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPlatform(p)}
              className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-colors ${
                platform === p
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              }`}
            >
              {p === "both" ? "Both" : p === "instagram" ? "Instagram" : "TikTok"}
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={!username.trim()}
          className="w-full py-3 rounded-xl bg-blue-600 text-white font-semibold text-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          Analyze Profile
        </button>
      </div>
    </form>
  );
}
