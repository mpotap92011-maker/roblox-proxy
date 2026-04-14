# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Roblox Proxy API

### Endpoint

`GET /api/roblox/gamepasses/:userId`

Returns all public gamepasses for a Roblox user across all their public games.

**Response:**
```json
{
  "userId": 123456,
  "gamepasses": [
    {
      "gamepassId": 111,
      "name": "VIP",
      "price": 100,
      "iconImageAssetId": 99999,
      "gameId": 222,
      "gameName": "My Game",
      "rootPlaceId": 333,
      "iconImageUrl": "https://www.roblox.com/asset-thumbnail/image?assetId=99999&width=150&height=150&format=png",
      "purchaseUrl": "https://www.roblox.com/game-pass/111/redirect"
    }
  ]
}
```

### Usage from Roblox Studio (Lua)

```lua
local HttpService = game:GetService("HttpService")

local SERVER_URL = "https://YOUR_DOMAIN.replit.app/api/roblox/gamepasses/"

local function getGamepasses(userId)
    local url = SERVER_URL .. tostring(userId)
    local success, response = pcall(function()
        return HttpService:GetAsync(url)
    end)
    
    if not success then
        warn("Failed to fetch gamepasses:", response)
        return {}
    end
    
    local data = HttpService:JSONDecode(response)
    return data.gamepasses or {}
end

-- When a player claims a stand:
local function onStandClaimed(userId)
    local gamepasses = getGamepasses(userId)
    -- Display gamepasses on stand buttons
    for i, pass in ipairs(gamepasses) do
        print(i, pass.name, pass.price, pass.gamepassId)
    end
end
```
