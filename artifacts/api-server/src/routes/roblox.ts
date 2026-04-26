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

  // Sort: cheapest first, free passes last
  gamepasses.sort((a, b) => {
    if (a.price === null && b.price === null) return 0;
    if (a.price === null) return 1;
    if (b.price === null) return -1;
    return a.price - b.price;
  });

  req.log.info(
    { userId, gameCount: games.length, count: gamepasses.length },
    "Returning gamepasses",
  );

  res.json({ userId, gamepasses });
});

export default router;
