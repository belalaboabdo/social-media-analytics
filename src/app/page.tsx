import SearchBar from "@/components/SearchBar";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-16">
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold mb-3">Social Media Analytics</h1>
        <p className="text-gray-500 dark:text-gray-400 max-w-md mx-auto">
          Search any public TikTok or Instagram profile and get insights on their
          social media presence.
        </p>
      </div>

      <SearchBar />

      <div className="mt-12 text-center text-xs text-gray-400 dark:text-gray-500 max-w-lg">
        <p>
          Lookups work for any public Instagram or TikTok profile.
          Powered by EnsembleData.
        </p>
      </div>
    </div>
  );
}
