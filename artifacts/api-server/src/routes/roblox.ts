import { Router, type IRouter } from "express";

const router: IRouter = Router();

interface RobloxGame {
  id: number;
  rootPlaceId: number;
  name: string;
  creatorId: number;
}

interface RobloxGamepass {
  id: number;
  name: string;
  displayName: string;
  productId: number | null;
  price: number | null;
  iconImageAssetId: number | null;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Roblox API error: ${res.status} ${res.statusText} for ${url}`);
  }
  return res.json() as Promise<T>;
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

    games.push(...data.data);
    cursor = data.nextPageCursor;
  } while (cursor);

  return games;
}

async function getGamepasses(placeId: number): Promise<RobloxGamepass[]> {
  let cursor: string | null = null;
  const passes: RobloxGamepass[] = [];

  do {
    const url =
      `https://games.roblox.com/v1/games/${placeId}/game-passes?limit=100&sortOrder=Asc` +
      (cursor ? `&cursor=${cursor}` : "");

    const data = await fetchJson<{
      data: RobloxGamepass[];
      nextPageCursor: string | null;
    }>(url);

    passes.push(...data.data);
    cursor = data.nextPageCursor;
  } while (cursor);

  return passes;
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

  const gamepassResults = await Promise.allSettled(
    games.map(async (game) => {
      const passes = await getGamepasses(game.rootPlaceId);
      return passes.map((pass) => ({
        gamepassId: pass.id,
        name: pass.displayName || pass.name,
        price: pass.price,
        iconImageAssetId: pass.iconImageAssetId,
        gameId: game.id,
        gameName: game.name,
        rootPlaceId: game.rootPlaceId,
        iconImageUrl: pass.iconImageAssetId
          ? `https://www.roblox.com/asset-thumbnail/image?assetId=${pass.iconImageAssetId}&width=150&height=150&format=png`
          : null,
        purchaseUrl: `https://www.roblox.com/game-pass/${pass.id}/redirect`,
      }));
    }),
  );

  const gamepasses = gamepassResults.flatMap((result) =>
    result.status === "fulfilled" ? result.value : [],
  );

  req.log.info({ userId, count: gamepasses.length }, "Returning gamepasses");

  res.json({ userId, gamepasses });
});

export default router;
