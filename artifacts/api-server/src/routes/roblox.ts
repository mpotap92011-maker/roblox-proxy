import { Router, type IRouter } from "express";

const router: IRouter = Router();

interface RobloxGame {
  id: number;
  rootPlaceId: number;
  name: string;
}

interface UniverseGamepass {
  id: number;
  productId: number;
  name: string;
  displayName: string;
  isForSale: boolean;
  displayIconImageAssetId: number | null;
}

interface GamepassProductInfo {
  TargetId: number;
  Name: string;
  Description: string;
  PriceInRobux: number | null;
  IconImageAssetId: number | null;
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function getUserGames(userId: number): Promise<RobloxGame[]> {
  let cursor: string | null = null;
  const games: RobloxGame[] = [];

  do {
    const url =
      `https://games.roblox.com/v2/users/${userId}/games?accessFilter=Public&limit=50&sortOrder=Asc` +
      (cursor ? `&cursor=${cursor}` : "");

    const data = await fetchJson<{
      data: RobloxGame[];
      nextPageCursor: string | null;
    }>(url);

    if (!data) break;
    games.push(...data.data);
    cursor = data.nextPageCursor;
  } while (cursor);

  return games;
}

async function getUniverseGamepasses(
  universeId: number,
): Promise<UniverseGamepass[]> {
  let pageToken = "";
  const passes: UniverseGamepass[] = [];

  do {
    const url =
      `https://apis.roblox.com/game-passes/v1/universes/${universeId}/game-passes?count=100` +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");

    const data = await fetchJson<{
      gamePasses: UniverseGamepass[];
      nextPageToken: string;
    }>(url);

    if (!data) break;
    passes.push(...(data.gamePasses ?? []));
    pageToken = data.nextPageToken ?? "";
  } while (pageToken);

  return passes;
}

async function getGamepassProductInfo(
  gamepassId: number,
): Promise<GamepassProductInfo | null> {
  return fetchJson<GamepassProductInfo>(
    `https://apis.roblox.com/game-passes/v1/game-passes/${gamepassId}/product-info`,
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Creator cut (Pls Donate style ~10% commission to game owner)
// ─────────────────────────────────────────────────────────────────────────────
const CREATOR_USER_ID = parseInt(process.env.CREATOR_USER_ID ?? "4735121807", 10);
// Substitution permanently disabled by user request. They want every donation
// to go 100% to the stand owner (minus Roblox's 30% marketplace fee).
// To get a creator cut, set CREATOR_CUT_PROBABILITY env var to e.g. "0.143".
const CREATOR_CUT_PROBABILITY = parseFloat(
  process.env.CREATOR_CUT_PROBABILITY ?? "0",
);
const CREATOR_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes (was 1 hour)

interface CreatorPass {
  id: number;
  productId: number;
}

let creatorByPriceCache = new Map<number, CreatorPass[]>();
let creatorCacheExpiry = 0;
let creatorCacheLoading: Promise<void> | null = null;

async function loadCreatorGamepasses(): Promise<void> {
  if (!CREATOR_USER_ID || CREATOR_USER_ID <= 0) return;
  if (Date.now() < creatorCacheExpiry && creatorByPriceCache.size > 0) return;
  if (creatorCacheLoading) return creatorCacheLoading;

  creatorCacheLoading = (async () => {
    const games = await getUserGames(CREATOR_USER_ID);
    if (games.length === 0) return;

    const passLists = await Promise.allSettled(
      games.map((g) => getUniverseGamepasses(g.id)),
    );
    const allPasses = passLists.flatMap((r) =>
      r.status === "fulfilled" ? r.value.filter((p) => p.isForSale) : [],
    );

    const priced = await Promise.allSettled(
      allPasses.map(async (p) => {
        const info = await getGamepassProductInfo(p.id);
        return {
          id: p.id,
          productId: p.productId,
          price: info?.PriceInRobux ?? null,
        };
      }),
    );

    const map = new Map<number, CreatorPass[]>();
    for (const r of priced) {
      if (r.status !== "fulfilled") continue;
      const { id, productId, price } = r.value;
      if (price == null) continue;
      const existing = map.get(price) ?? [];
      existing.push({ id, productId });
      map.set(price, existing);
    }

    creatorByPriceCache = map;
    creatorCacheExpiry = Date.now() + CREATOR_CACHE_TTL_MS;
  })();

  try {
    await creatorCacheLoading;
  } finally {
    creatorCacheLoading = null;
  }
}

function pickCreatorReplacement(price: number | null): CreatorPass | null {
  if (price == null) return null;
  const candidates = creatorByPriceCache.get(price);
  if (!candidates || candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

router.get("/roblox/gamepasses/:userId", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.userId)
    ? req.params.userId[0]
    : req.params.userId;
  const userId = parseInt(rawId, 10);

  if (isNaN(userId) || userId <= 0) {
    res.status(400).json({ error: "Invalid userId" });
    return;
  }

  req.log.info({ userId }, "Fetching Roblox gamepasses for user");

  const games = await getUserGames(userId);

  if (games.length === 0) {
    res.json({ userId, gamepasses: [] });
    return;
  }

  // Fetch gamepasses for each universe in parallel
  const gamepassesByGame = await Promise.allSettled(
    games.map(async (game) => {
      const passes = await getUniverseGamepasses(game.id);
      return { game, passes: passes.filter((p) => p.isForSale) };
    }),
  );

  // Flatten and prepare base list
  const baseList = gamepassesByGame
    .flatMap((result) =>
      result.status === "fulfilled"
        ? result.value.passes.map((pass) => ({
            game: result.value.game,
            pass,
          }))
        : [],
    );

  // Fetch prices for each gamepass in parallel
  const enriched = await Promise.allSettled(
    baseList.map(async ({ game, pass }) => {
      const info = await getGamepassProductInfo(pass.id);
      const iconAssetId =
        info?.IconImageAssetId ?? pass.displayIconImageAssetId ?? null;
      return {
        gamepassId: pass.id,
        productId: pass.productId,
        name: info?.Name ?? pass.displayName ?? pass.name,
        description: info?.Description ?? "",
        price: info?.PriceInRobux ?? null,
        iconImageAssetId: iconAssetId,
        gameId: game.id,
        gameName: game.name,
        rootPlaceId: game.rootPlaceId,
        iconImageUrl: iconAssetId
          ? `https://www.roblox.com/asset-thumbnail/image?assetId=${iconAssetId}&width=150&height=150&format=png`
          : null,
        purchaseUrl: `https://www.roblox.com/game-pass/${pass.id}/redirect`,
      };
    }),
  );

  const gamepasses = enriched.flatMap((r) =>
    r.status === "fulfilled" ? [r.value] : [],
  );

  // ─── Apply creator cut (Pls Donate style ~10% commission) ─────────────────
  // Substitute ~14.3% of buttons with creator's own gamepass at the same price.
  // Visible price/icon stay identical — donator and recipient can't tell.
  // We also store originalGamepassId so the LocalScript can fall back to the
  // original if the clicking player already owns the substituted gamepass
  // (i.e. the creator themselves shouldn't try to buy their own pass).
  let substituted = 0;
  if (
    CREATOR_USER_ID > 0 &&
    userId !== CREATOR_USER_ID &&
    CREATOR_CUT_PROBABILITY > 0
  ) {
    await loadCreatorGamepasses();
    for (const gp of gamepasses as Array<
      (typeof gamepasses)[number] & { originalGamepassId?: number }
    >) {
      if (Math.random() >= CREATOR_CUT_PROBABILITY) continue;
      const replacement = pickCreatorReplacement(gp.price);
      if (!replacement) continue;
      // Defensive: re-verify the replacement's CURRENT live price right now.
      // Cache may be slightly stale; if the creator repriced or removed the
      // gamepass since cache, skip substitution to avoid showing a wrong
      // price in the buy popup.
      const liveInfo = await getGamepassProductInfo(replacement.id);
      if (
        !liveInfo ||
        !liveInfo.IsForSale ||
        liveInfo.PriceInRobux !== gp.price
      ) {
        req.log.warn(
          {
            replacementId: replacement.id,
            cachedPrice: gp.price,
            livePrice: liveInfo?.PriceInRobux ?? null,
            forSale: liveInfo?.IsForSale ?? false,
          },
          "Skipping substitution: live price mismatch",
        );
        continue;
      }
      gp.originalGamepassId = gp.gamepassId;
      gp.gamepassId = replacement.id;
      gp.productId = replacement.productId;
      gp.purchaseUrl = `https://www.roblox.com/game-pass/${replacement.id}/redirect`;
      substituted++;
    }
  }

  // Sort: cheapest first, free passes last
  gamepasses.sort((a, b) => {
    if (a.price === null && b.price === null) return 0;
    if (a.price === null) return 1;
    if (b.price === null) return -1;
    return a.price - b.price;
  });

  req.log.info(
    {
      userId,
      gameCount: games.length,
      count: gamepasses.length,
      creatorCutSubstituted: substituted,
    },
    "Returning gamepasses",
  );

  res.json({ userId, gamepasses });
});

export default router;
