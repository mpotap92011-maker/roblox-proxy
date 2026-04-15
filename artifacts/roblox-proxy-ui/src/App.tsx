import { useState } from "react";

const PROXY_URL = "https://3b720225-74b0-4612-8c93-46f478cc12cb-00-1vnshtekyogp8.picard.replit.dev/api/roblox/gamepasses/";

const STAND_SCRIPT = `-- Script внутри Stand Part (заменяет существующий Script в Part)
-- Переименуй Part в "Stand" (Properties → Name → Stand)
local HttpService   = game:GetService("HttpService")
local Players       = game:GetService("Players")

local stand          = script.Parent
local prompt         = stand:WaitForChild("ProximityPrompt")
local scrollFrame    = stand:WaitForChild("SurfaceGui")
                           :WaitForChild("ButtonsGui")
                           :WaitForChild("ScrollingFrame")
local sampleButton   = scrollFrame:WaitForChild("SampleButton")
local textCanvas     = stand:WaitForChild("TextCanvas")

local PROXY = "${PROXY_URL}"
local currentOwner = nil

-- Найти TextLabel внутри TextCanvas (для подписи "Unclaimed Stand")
local function getLabel()
    return textCanvas and textCanvas:FindFirstChildWhichIsA("TextLabel", true)
end

-- Удалить все кнопки кроме шаблона
local function clearButtons()
    for _, c in ipairs(scrollFrame:GetChildren()) do
        if c:IsA("GuiObject") and c.Name ~= "SampleButton"
           and not c:IsA("UIGridLayout") and not c:IsA("UIListLayout")
           and not c:IsA("UIPadding") then
            c:Destroy()
        end
    end
end

-- Сбросить стенд
local function releaseStand()
    currentOwner = nil
    prompt.Enabled = true
    clearButtons()
    local lbl = getLabel()
    if lbl then lbl.Text = "Unclaimed Stand" end
end

-- Запрос геймпасов через прокси
local function fetchGamepasses(userId)
    local ok, resp = pcall(HttpService.GetAsync, HttpService,
                            PROXY .. tostring(userId), true)
    if not ok then
        warn("[Proxy] Ошибка запроса:", resp)
        return {}
    end
    local ok2, data = pcall(HttpService.JSONDecode, HttpService, resp)
    if not ok2 then
        warn("[Proxy] Ошибка JSON:", data)
        return {}
    end
    return data.gamepasses or {}
end

-- Когда игрок занимает стенд (ProximityPrompt)
prompt.Triggered:Connect(function(player)
    if currentOwner then return end   -- стенд уже занят
    currentOwner = player
    prompt.Enabled = false            -- отключить чтобы другие не занимали

    -- Обновить подпись стенда
    local lbl = getLabel()
    if lbl then lbl.Text = player.Name .. "'s Stand" end

    clearButtons()

    -- Загрузить геймпасы
    local passes = fetchGamepasses(player.UserId)

    if #passes == 0 then
        if lbl then lbl.Text = player.Name .. "\\n(нет геймпасов)" end
    end

    for _, pass in ipairs(passes) do
        local btn = sampleButton:Clone()
        btn.Name    = "GP_" .. pass.gamepassId
        btn.Visible = true

        -- Сохраняем ID для LocalScript
        btn:SetAttribute("GamepassId", pass.gamepassId)

        -- Иконка
        local icon = btn:FindFirstChild("Icon")
        if icon then
            icon.Image = pass.iconImageUrl or ""
        end

        -- Текст (название + цена)
        local label = btn:FindFirstChild("TextLabel")
        if label then
            local price = pass.price and (tostring(pass.price) .. " R$") or "Free"
            label.Text = pass.name .. "\\n" .. price
        end

        btn.Parent = scrollFrame
    end

    -- Автоматически освободить стенд когда игрок уходит
    local conn
    conn = Players.PlayerRemoving:Connect(function(p)
        if p == player then
            releaseStand()
            conn:Disconnect()
        end
    end)
end)`;

const LOCAL_SCRIPT = `-- LocalScript → StarterPlayerScripts
-- ЗАМЕНЯЕТ существующий LocalScript в StarterPlayerScripts
-- Обрабатывает клики по кнопкам геймпасов и запрашивает покупку
local Players           = game:GetService("Players")
local MarketplaceService = game:GetService("MarketplaceService")

local player = Players.LocalPlayer

-- Ждём стенд (убедись что Part переименован в "Stand")
local stand = workspace:WaitForChild("Stand", 30)
if not stand then warn("Stand not found in Workspace!"); return end

local scrollFrame = stand
    :WaitForChild("SurfaceGui")
    :WaitForChild("ButtonsGui")
    :WaitForChild("ScrollingFrame")

-- Подключить кнопку геймпасса
local function connectButton(btn)
    if not btn:IsA("GuiButton") then return end
    if btn.Name == "SampleButton" then return end  -- шаблон — пропустить

    btn.MouseButton1Click:Connect(function()
        local gpId = btn:GetAttribute("GamepassId")
        if gpId then
            -- Запрашивает у игрока покупку геймпасса
            MarketplaceService:PromptGamePassPurchase(player, gpId)
        end
    end)
end

-- Подключить уже существующие кнопки
for _, child in ipairs(scrollFrame:GetChildren()) do
    connectButton(child)
end

-- Подключать новые кнопки по мере появления
scrollFrame.ChildAdded:Connect(connectButton)`;

function CopyButton({ text, label = "Копировать" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      style={{ background: copied ? "#16a34a" : "#3b82f6", color: "#fff", border: "none", borderRadius: 6, padding: "7px 16px", cursor: "pointer", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}
    >
      {copied ? "✓ Скопировано!" : label}
    </button>
  );
}

function CodeBlock({ code, title, note }: { code: string; title: string; note?: string }) {
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: note ? 6 : 10 }}>
        <span style={{ fontWeight: 700, fontSize: 16 }}>{title}</span>
        <CopyButton text={code} />
      </div>
      {note && <div style={{ background: "#fef9c3", border: "1px solid #fde047", borderRadius: 6, padding: "8px 14px", fontSize: 13, color: "#713f12", marginBottom: 10 }}>{note}</div>}
      <pre style={{ background: "#0f172a", color: "#cbd5e1", borderRadius: 10, padding: "18px 22px", fontSize: 12.5, overflow: "auto", margin: 0, lineHeight: 1.65, maxHeight: 480 }}>{code}</pre>
    </div>
  );
}

export default function App() {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 880, margin: "0 auto", padding: "36px 20px", color: "#0f172a" }}>

      <div style={{ background: "#0f172a", color: "#fff", borderRadius: 14, padding: "26px 34px", marginBottom: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <div style={{ width: 9, height: 9, borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 6px #4ade80" }} />
          <span style={{ color: "#86efac", fontSize: 13, fontWeight: 600 }}>Сервер работает</span>
        </div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 800 }}>Roblox Gamepass Proxy</h1>
        <p style={{ margin: 0, color: "#94a3b8", fontSize: 14 }}>Аналог Pls Donate — все геймпасы игрока из всех его игр</p>
      </div>

      {/* Steps */}
      <div style={{ background: "#f0fdf4", border: "2px solid #86efac", borderRadius: 12, padding: "20px 24px", marginBottom: 28 }}>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 16, color: "#15803d" }}>Что нужно сделать в Roblox Studio</div>
        {[
          { step: "1", title: "Переименуй Part стенда в Stand", desc: "Нажми на Part в Explorer → Properties → Name → введи Stand" },
          { step: "2", title: "SampleButton сделай невидимым", desc: 'Выбери SampleButton → Properties → Visible = false (это шаблон для клонирования)' },
          { step: "3", title: "Замени Script внутри Stand Part", desc: "Открой Script который уже есть внутри Part → удали всё → вставь «Скрипт стенда» ниже" },
          { step: "4", title: "Замени LocalScript в StarterPlayerScripts", desc: "Открой тот LocalScript (который был сломан) → удали всё → вставь «LocalScript» ниже" },
          { step: "5", title: "Game Settings → Security → Allow HTTP Requests ✓", desc: "Без этого HTTP-запросы к серверу не работают" },
        ].map(({ step, title, desc }) => (
          <div key={step} style={{ display: "flex", gap: 14, marginBottom: 12, alignItems: "flex-start" }}>
            <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#16a34a", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 13, flexShrink: 0 }}>{step}</div>
            <div><div style={{ fontWeight: 600, fontSize: 14 }}>{title}</div><div style={{ color: "#4b7c5a", fontSize: 13 }}>{desc}</div></div>
          </div>
        ))}
      </div>

      <CodeBlock
        title="Скрипт стенда (Script внутри Stand Part)"
        note="⚠️ Это Script (не LocalScript). Вставь внутрь твоего Part-стенда. Заменяет существующий Script там же."
        code={STAND_SCRIPT}
      />

      <CodeBlock
        title="LocalScript (StarterPlayerScripts)"
        note="⚠️ Заменяет сломанный LocalScript который был там. Удали старый код, вставь этот."
        code={LOCAL_SCRIPT}
      />

      {/* URL */}
      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10, padding: "16px 20px" }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#1d4ed8", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.06em" }}>URL прокси (уже вшит в скрипты)</div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <code style={{ flex: 1, background: "#fff", border: "1px solid #bfdbfe", borderRadius: 6, padding: "7px 12px", fontSize: 12, color: "#1e40af", wordBreak: "break-all" }}>{PROXY_URL}</code>
          <CopyButton text={PROXY_URL} label="Копировать" />
        </div>
      </div>
    </div>
  );
}
