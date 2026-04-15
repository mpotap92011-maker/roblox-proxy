import { useState } from "react";

const PROXY_URL = "https://3b720225-74b0-4612-8c93-46f478cc12cb-00-1vnshtekyogp8.picard.replit.dev/api/roblox/gamepasses/";

const SERVER_SCRIPT = `-- ServerScript (вставь в ServerScriptService)
local HttpService = game:GetService("HttpService")
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")

local PROXY_URL = "${PROXY_URL}"

-- Получить все геймпасы игрока
local function getGamepasses(userId)
    local ok, resp = pcall(function()
        return HttpService:GetAsync(PROXY_URL .. tostring(userId), true)
    end)
    if not ok then
        warn("[Proxy] Ошибка:", resp)
        return {}
    end
    local ok2, data = pcall(HttpService.JSONDecode, HttpService, resp)
    if not ok2 then return {} end
    return data.gamepasses or {}
end

-- Когда игрок занимает стенд — вызови эту функцию
-- standOwner = объект Player который занял стенд
-- standGui = SurfaceGui / BillboardGui на стенде (твой интерфейс)
local function onPlayerClaimStand(standOwner, standGui)
    local gamepasses = getGamepasses(standOwner.UserId)

    -- Пример: обновить кнопки на стенде
    -- Адаптируй под свой GUI
    for i, pass in ipairs(gamepasses) do
        local button = standGui:FindFirstChild("Button" .. i)
        if button then
            button.Text = pass.name .. "\\n" .. (pass.price and (pass.price .. " R$") or "Free")
            button.Visible = true

            -- Клик по кнопке = предложить купить
            button.MouseButton1Click:Connect(function()
                local buyer = Players:GetPlayerFromCharacter(button.Parent.Parent.Parent)
                if buyer then
                    MarketplaceService:PromptGamePassPurchase(buyer, pass.gamepassId)
                end
            end)

            -- Иконка геймпасса
            local icon = button:FindFirstChild("Icon")
            if icon and pass.iconImageUrl then
                icon.Image = pass.iconImageUrl
            end
        end
    end
end

-- ПРИМЕР подключения:
-- Твой стенд должен вызывать onPlayerClaimStand когда игрок его занимает
-- game.Workspace.Stand.ClaimEvent.OnServerEvent:Connect(function(player)
--     onPlayerClaimStand(player, game.Workspace.Stand.SurfaceGui)
-- end)`;

const LOCAL_SCRIPT = `-- LocalScript (в StarterPlayerScripts или внутри GUI)
local ReplicatedStorage = game:GetService("ReplicatedStorage")

-- Когда игрок нажимает "Занять стенд" — отправь событие на сервер
local claimEvent = ReplicatedStorage:WaitForChild("ClaimStandEvent")

local claimButton = script.Parent -- кнопка "Занять стенд"
claimButton.MouseButton1Click:Connect(function()
    claimEvent:FireServer()
end)`;

function CopyButton({ text, label = "Копировать" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      style={{
        background: copied ? "#16a34a" : "#3b82f6",
        color: "#fff",
        border: "none",
        borderRadius: 6,
        padding: "7px 16px",
        cursor: "pointer",
        fontSize: 13,
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {copied ? "✓ Скопировано!" : label}
    </button>
  );
}

function CodeBlock({ code, title }: { code: string; title: string }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <span style={{ fontWeight: 700, fontSize: 16 }}>{title}</span>
        <CopyButton text={code} />
      </div>
      <pre style={{
        background: "#0f172a",
        color: "#cbd5e1",
        borderRadius: 10,
        padding: "18px 22px",
        fontSize: 13,
        overflow: "auto",
        margin: 0,
        lineHeight: 1.65,
        maxHeight: 420,
      }}>{code}</pre>
    </div>
  );
}

export default function App() {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 860, margin: "0 auto", padding: "36px 20px", color: "#0f172a" }}>

      {/* Header */}
      <div style={{ background: "#0f172a", color: "#fff", borderRadius: 14, padding: "28px 36px", marginBottom: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <div style={{ width: 9, height: 9, borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 6px #4ade80" }} />
          <span style={{ color: "#86efac", fontSize: 13, fontWeight: 600 }}>Сервер работает</span>
        </div>
        <h1 style={{ margin: "0 0 8px", fontSize: 26, fontWeight: 800 }}>Roblox Gamepass Proxy</h1>
        <p style={{ margin: 0, color: "#94a3b8", fontSize: 15 }}>
          Аналог Pls Donate — возвращает ВСЕ геймпасы игрока из ВСЕХ его игр
        </p>
      </div>

      {/* URL */}
      <div style={{ background: "#eff6ff", border: "2px solid #3b82f6", borderRadius: 10, padding: "18px 22px", marginBottom: 28 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#1d4ed8", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.08em" }}>
          Рабочий URL (публичный, без публикации)
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <code style={{ flex: 1, background: "#fff", border: "1px solid #bfdbfe", borderRadius: 6, padding: "8px 14px", fontSize: 13, color: "#1e40af", wordBreak: "break-all" }}>
            {PROXY_URL}<span style={{ color: "#93c5fd" }}>:userId</span>
          </code>
          <CopyButton text={PROXY_URL} label="Копировать URL" />
        </div>
      </div>

      {/* Steps */}
      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "20px 24px", marginBottom: 28 }}>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 14 }}>Как подключить в Roblox Studio</div>
        {[
          ["Game Settings → Security → Allow HTTP Requests ✓", "Включи HTTP-запросы"],
          ["В ServerScriptService создай Script и вставь серверный скрипт ниже", "Серверный скрипт"],
          ["В StarterPlayerScripts создай LocalScript для кнопки \"Занять стенд\"", "Клиентский скрипт"],
          ["В ReplicatedStorage создай RemoteEvent с именем ClaimStandEvent", "Событие"],
        ].map(([title, desc], i) => (
          <div key={i} style={{ display: "flex", gap: 14, marginBottom: i < 3 ? 12 : 0, alignItems: "flex-start" }}>
            <div style={{ width: 26, height: 26, borderRadius: "50%", background: "#3b82f6", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 13, flexShrink: 0 }}>{i + 1}</div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{desc}</div>
              <div style={{ color: "#64748b", fontSize: 13 }}>{title}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Scripts */}
      <CodeBlock title="Серверный скрипт (Script → ServerScriptService)" code={SERVER_SCRIPT} />
      <CodeBlock title="Клиентский скрипт (LocalScript → StarterPlayerScripts)" code={LOCAL_SCRIPT} />

      {/* Fields */}
      <div>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 12 }}>Что возвращает сервер для каждого геймпасса</div>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden" }}>
          <thead>
            <tr style={{ background: "#f1f5f9" }}>
              <th style={{ padding: "11px 16px", textAlign: "left", color: "#475569", fontWeight: 700 }}>Поле</th>
              <th style={{ padding: "11px 16px", textAlign: "left", color: "#475569", fontWeight: 700 }}>Использование</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["gamepassId", "Передай в MarketplaceService:PromptGamePassPurchase(player, gamepassId)"],
              ["name", "Текст кнопки на стенде"],
              ["price", "Цена в R$ (показать рядом с именем)"],
              ["iconImageUrl", "ImageLabel.Image — иконка геймпасса"],
              ["gameName", "Из какой игры геймпасс"],
            ].map(([f, d], i) => (
              <tr key={f} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                <td style={{ padding: "10px 16px", fontFamily: "monospace", color: "#2563eb", borderTop: "1px solid #e2e8f0", fontWeight: 600 }}>{f}</td>
                <td style={{ padding: "10px 16px", color: "#475569", borderTop: "1px solid #e2e8f0" }}>{d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
