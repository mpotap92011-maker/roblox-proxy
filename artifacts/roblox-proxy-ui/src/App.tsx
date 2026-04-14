import { useState } from "react";

const DEV_DOMAIN = "3b720225-74b0-4612-8c93-46f478cc12cb-00-1vnshtekyogp8.picard.replit.dev";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={copy}
      style={{
        background: copied ? "#16a34a" : "#2563eb",
        color: "#fff",
        border: "none",
        borderRadius: 6,
        padding: "6px 14px",
        cursor: "pointer",
        fontSize: 13,
        fontWeight: 600,
        transition: "background 0.2s",
      }}
    >
      {copied ? "✓ Скопировано!" : "Копировать"}
    </button>
  );
}

function App() {
  const isLive = !window.location.hostname.includes("localhost");
  const domain = isLive ? window.location.origin : `https://${DEV_DOMAIN}`;
  const apiUrl = `${domain}/api/roblox/gamepasses/`;

  const luaCode = `local HttpService = game:GetService("HttpService")

-- Вставьте ваш URL ниже
local PROXY_URL = "${apiUrl}"

local function getGamepasses(userId)
    local ok, resp = pcall(function()
        return HttpService:GetAsync(PROXY_URL .. tostring(userId))
    end)
    if not ok then
        warn("[GamepassProxy] Ошибка:", resp)
        return {}
    end
    local data = HttpService:JSONDecode(resp)
    return data.gamepasses or {}
end

-- Пример использования: вызывается когда игрок занимает стенд
local function onStandClaimed(player)
    local gamepasses = getGamepasses(player.UserId)

    for i, pass in ipairs(gamepasses) do
        -- Создайте кнопку на стенде для каждого геймпасса
        print(string.format(
            "[%d] %s — %s R$",
            pass.gamepassId,
            pass.name,
            tostring(pass.price)
        ))
        -- pass.gamepassId  → ID для MarketplaceService:PromptGamePassPurchase
        -- pass.name        → название для текста кнопки
        -- pass.price       → цена в робуксах
        -- pass.iconImageUrl → ссылка на иконку для ImageLabel
    end
end

-- Покупка геймпасса по кнопке:
-- local MarketplaceService = game:GetService("MarketplaceService")
-- MarketplaceService:PromptGamePassPurchase(player, pass.gamepassId)`;

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 820, margin: "0 auto", padding: "40px 20px", color: "#1a1a1a" }}>

      {/* Header */}
      <div style={{ background: "#0f172a", color: "#fff", borderRadius: 14, padding: "32px 40px", marginBottom: 32 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 8px #22c55e" }} />
          <span style={{ color: "#86efac", fontSize: 14, fontWeight: 600 }}>Сервер работает</span>
        </div>
        <h1 style={{ margin: 0, fontSize: 30, fontWeight: 700 }}>Roblox Gamepass Proxy</h1>
        <p style={{ margin: "10px 0 0", color: "#94a3b8", fontSize: 16 }}>
          Прокси-сервер для получения геймпассов игрока — аналог Pls Donate
        </p>
      </div>

      {/* URL Box */}
      <div style={{ background: "#f8fafc", border: "2px solid #2563eb", borderRadius: 10, padding: "20px 24px", marginBottom: 32 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#2563eb", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Твой рабочий URL для Lua-скрипта
        </div>
        <div style={{ fontFamily: "monospace", fontSize: 14, color: "#1e293b", wordBreak: "break-all", marginBottom: 12, background: "#fff", padding: "10px 14px", borderRadius: 6, border: "1px solid #e2e8f0" }}>
          {apiUrl}<span style={{ color: "#94a3b8" }}>:userId</span>
        </div>
        <CopyButton text={apiUrl} />
      </div>

      {/* Lua Code */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Lua-скрипт для Roblox Studio</h2>
          <CopyButton text={luaCode} />
        </div>
        <p style={{ color: "#64748b", fontSize: 14, marginBottom: 12, marginTop: 0 }}>
          Вставьте в <strong>Script</strong> внутри <strong>ServerScriptService</strong>.
          Перед использованием включите HTTP: <em>Game Settings → Security → Allow HTTP Requests ✓</em>
        </p>
        <pre style={{
          background: "#0f172a",
          color: "#e2e8f0",
          borderRadius: 10,
          padding: "20px 24px",
          fontSize: 13,
          overflow: "auto",
          margin: 0,
          lineHeight: 1.6,
        }}>{luaCode}</pre>
      </div>

      {/* Fields table */}
      <div style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 12 }}>Поля каждого геймпасса в ответе</h2>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, borderRadius: 8, overflow: "hidden", border: "1px solid #e2e8f0" }}>
          <thead>
            <tr style={{ background: "#f1f5f9" }}>
              <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 600, color: "#475569" }}>Поле</th>
              <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 600, color: "#475569" }}>Описание</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["gamepassId", "ID геймпасса → передай в MarketplaceService:PromptGamePassPurchase"],
              ["name", "Название геймпасса → текст кнопки на стенде"],
              ["price", "Цена в робуксах (может быть nil)"],
              ["iconImageUrl", "URL иконки → вставь в ImageLabel.Image"],
              ["purchaseUrl", "Прямая ссылка на покупку"],
              ["gameName", "Название игры, которой принадлежит геймпасс"],
            ].map(([field, desc], i) => (
              <tr key={field} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                <td style={{ padding: "11px 16px", fontFamily: "monospace", color: "#2563eb", borderTop: "1px solid #e2e8f0", fontWeight: 600 }}>{field}</td>
                <td style={{ padding: "11px 16px", color: "#475569", borderTop: "1px solid #e2e8f0" }}>{desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Example response */}
      <div>
        <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 12 }}>Пример ответа сервера</h2>
        <pre style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "18px 22px", fontSize: 13, overflow: "auto", margin: 0, lineHeight: 1.6 }}>{`GET /api/roblox/gamepasses/123456

{
  "userId": 123456,
  "gamepasses": [
    {
      "gamepassId": 7654321,
      "name": "VIP Access",
      "price": 200,
      "iconImageUrl": "https://www.roblox.com/asset-thumbnail/image?assetId=...",
      "purchaseUrl": "https://www.roblox.com/game-pass/7654321/redirect",
      "gameName": "My Awesome Game",
      "rootPlaceId": 987654
    }
  ]
}`}</pre>
      </div>
    </div>
  );
}

export default App;
