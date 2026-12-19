import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default {
	...defineCloudflareConfig({
		incrementalCache: staticAssetsIncrementalCache,
		enableCacheInterception: true,
	}),
	// The camera's pose-engine files are fetched and hash-verified before every build.
	buildCommand: "node scripts/fetch-formcheck-assets.mjs && npm run build && node scripts/slim-route-manifests.mjs",
};
