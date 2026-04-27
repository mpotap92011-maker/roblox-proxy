import { useState } from "react";

const PROXY_URL = "https://3b720225-74b0-4612-8c93-46f478cc12cb-00-1vnshtekyogp8.picard.replit.dev/api/roblox/gamepasses/";

const STAND_SCRIPT = `-- Script внутри Stand (замени существующий Script в Part со стендом)
local HttpService = game:GetService("HttpService")
local Players     = game:GetService("Players")

-- script.Parent = Part стенда (с ProximityPrompt)
local standPart = script.Parent

-- Ищем ProximityPrompt
local prompt = standPart:WaitForChild("ProximityPrompt")

-- Ищем ScrollingFrame рекурсивно (работает даже если структура вложена глубже)
local scrollFrame = standPart:FindFirstChild("ScrollingFrame", true)
if not scrollFrame then
    error("[Stand] ScrollingFrame не найден! Проверь иерархию стенда.")
end

-- Ищем шаблон кнопки
local sampleButton = scrollFrame:WaitForChild("SampleButton")

-- Настраиваем ScrollingFrame для горизонтального скролла (один ряд, листать вправо)
scrollFrame.ScrollingDirection       = Enum.ScrollingDirection.X
scrollFrame.AutomaticCanvasSize      = Enum.AutomaticSize.X
scrollFrame.CanvasSize               = UDim2.new(0, 0, 0, 0)
scrollFrame.HorizontalScrollBarInset = Enum.ScrollBarInset.None
scrollFrame.ScrollBarThickness       = 6
scrollFrame.ClipsDescendants         = true

-- УДАЛЯЕМ UIGridLayout (он мешает — раскладывает в сетку, а нам нужен один ряд)
local oldGrid = scrollFrame:FindFirstChildOfClass("UIGridLayout")
if oldGrid then oldGrid:Destroy() end

-- Добавляем/настраиваем UIListLayout — кнопки в один горизонтальный ряд
local layout = scrollFrame:FindFirstChildOfClass("UIListLayout")
if not layout then
    layout = Instance.new("UIListLayout")
    layout.Parent = scrollFrame
end
layout.FillDirection       = Enum.FillDirection.Horizontal
layout.SortOrder           = Enum.SortOrder.LayoutOrder
layout.Padding             = UDim.new(0, 8)
layout.VerticalAlignment   = Enum.VerticalAlignment.Center
layout.HorizontalAlignment = Enum.HorizontalAlignment.Left

-- Ищем TextLabel для подписи "Unclaimed Stand" (рекурсивно в TextCanvas)
local textCanvas = standPart:FindFirstChild("TextCanvas")
local function getStandLabel()
    if textCanvas then
        return textCanvas:FindFirstChildWhichIsA("TextLabel", true)
    end
    return nil
end

local PROXY = "${PROXY_URL}"
local currentOwner = nil

local function clearButtons()
    for _, c in ipairs(scrollFrame:GetChildren()) do
        if (c:IsA("Frame") or c:IsA("TextButton") or c:IsA("ImageButton"))
            and c.Name ~= "SampleButton" then
            c:Destroy()
        end
    end
end

local function releaseStand()
    currentOwner = nil
    prompt.Enabled = true
    clearButtons()
    local lbl = getStandLabel()
    if lbl then lbl.Text = "Unclaimed Stand" end
end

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

-- Когда игрок занимает стенд через ProximityPrompt
prompt.Triggered:Connect(function(player)
    if currentOwner then return end
    currentOwner = player
    prompt.Enabled = false

    local lbl = getStandLabel()
    if lbl then lbl.Text = player.Name .. "'s Stand" end

    clearButtons()

    local passes = fetchGamepasses(player.UserId)

    if #passes == 0 then
        if lbl then lbl.Text = player.Name .. "\\n(нет геймпасов)" end
    end

    for i, pass in ipairs(passes) do
        local btn = sampleButton:Clone()
        btn.Name        = "GP_" .. pass.gamepassId
        btn.Visible     = true
        btn.LayoutOrder = i
        btn:SetAttribute("GamepassId", pass.gamepassId)
        -- Базова ціна (як її задав власник, до Regional Pricing)
        if pass.price then
            btn:SetAttribute("BasePrice", pass.price)
        end
        if pass.originalGamepassId then
            btn:SetAttribute("OriginalGamepassId", pass.originalGamepassId)
        end

        -- Иконка → значок Robux (R$), а не картинка геймпаса
        local icon = btn:FindFirstChild("Icon", true)
        if icon and icon:IsA("ImageLabel") then
            icon.Image = "rbxasset://textures/ui/common/robux.png"
        end

        -- Текст → только цена (без названия геймпаса)
        local label = btn:FindFirstChild("TextLabel", true)
        if label then
            label.Text = pass.price and tostring(pass.price) or "Free"
        end

        btn.Parent = scrollFrame
    end

    -- Освободить стенд когда игрок выходит
    local conn
    conn = Players.PlayerRemoving:Connect(function(p)
        if p == player then
            releaseStand()
            conn:Disconnect()
        end
    end)
end)`;

const LOCAL_SCRIPT = `-- LocalScript → StarterPlayerScripts (замени старый)
local Players            = game:GetService("Players")
local MarketplaceService = game:GetService("MarketplaceService")
local StarterGui         = game:GetService("StarterGui")

local player = Players.LocalPlayer

-- Запоминаем подключённые кнопки и фреймы, чтобы не дублировать
local connectedButtons = {}
local connectedFrames  = {}

-- Запоминаем по gpId → ожидаемая базовая цена (для детектора Regional Pricing)
local pendingPrompts = {}

local function notify(title, text, duration)
    pcall(function()
        StarterGui:SetCore("SendNotification", {
            Title    = title,
            Text     = text,
            Duration = duration or 10,
        })
    end)
end

local function regionalPricingMessage(basePrice, localPrice)
    return "This gamepass uses Regional Pricing (base " .. basePrice ..
        " R\\$, your region " .. localPrice .. " R\\$). " ..
        "Ask the owner to disable Regional Pricing in Creator Hub → Configure Game Pass → Sales."
end

-- Бэкап-детектор: если pre-check почему-то не сработал и игрок закрыл попап
MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(plr, gpId, wasPurchased)
    if plr ~= player then return end
    pendingPrompts[gpId] = nil
end)

-- Подключить одну кнопку геймпасса
local function connectButton(btn)
    if connectedButtons[btn] then return end
    if not (btn:IsA("TextButton") or btn:IsA("ImageButton")) then return end
    if btn.Name == "SampleButton" then return end

    connectedButtons[btn] = true

    btn.MouseButton1Click:Connect(function()
        local gpId    = btn:GetAttribute("GamepassId")
        local origId  = btn:GetAttribute("OriginalGamepassId")
        local basePrice = btn:GetAttribute("BasePrice")

        if not gpId then
            warn("[Stand] У кнопки нет атрибута GamepassId:", btn:GetFullName())
            return
        end

        -- Если этот геймпас уже принадлежит игроку — откатываемся на оригинал
        if origId then
            local ok, owns = pcall(function()
                return MarketplaceService:UserOwnsGamePassAsync(player.UserId, gpId)
            end)
            if ok and owns then
                print("[Stand] Уже владею", gpId, "→ откат на оригинал", origId)
                gpId = origId
            end
        end

        -- Pre-check: спрашиваем у Roblox локальную цену для этого игрока
        -- (на клиенте GetProductInfo часто возвращает уже Regional Price)
        if basePrice then
            local ok, info = pcall(function()
                return MarketplaceService:GetProductInfo(gpId, Enum.InfoType.GamePass)
            end)
            if ok and info and info.PriceInRobux and info.PriceInRobux ~= basePrice then
                warn("[Stand] Regional Pricing detected: base=" .. basePrice ..
                     " local=" .. info.PriceInRobux)
                notify(
                    "Regional Pricing detected",
                    regionalPricingMessage(basePrice, info.PriceInRobux),
                    12
                )
                return  -- НЕ открываем попап
            end
            pendingPrompts[gpId] = basePrice
        end

        print("[Stand] Покупка геймпасса:", gpId, "ожидаемая цена:", basePrice)
        MarketplaceService:PromptGamePassPurchase(player, gpId)
    end)
end

-- Подключить ВСЕ кнопки одного ScrollingFrame (текущие + будущие)
local function connectScrollingFrame(sf)
    if connectedFrames[sf] then return end
    connectedFrames[sf] = true

    for _, child in ipairs(sf:GetChildren()) do
        connectButton(child)
    end
    sf.ChildAdded:Connect(connectButton)
    print("[Stand] Подключён стенд:", sf:GetFullName())
end

-- Сканируем Workspace и находим ВСЕ стенды (а не только первый)
local function scanWorkspace()
    for _, obj in ipairs(workspace:GetDescendants()) do
        if obj:IsA("ScrollingFrame")
           and obj.Name == "ScrollingFrame"
           and obj:FindFirstChild("SampleButton") then
            connectScrollingFrame(obj)
        end
    end
end

-- Слушаем появление новых стендов в Workspace
workspace.DescendantAdded:Connect(function(obj)
    if obj:IsA("ScrollingFrame") and obj.Name == "ScrollingFrame" then
        task.spawn(function()
            local sample = obj:WaitForChild("SampleButton", 10)
            if sample then connectScrollingFrame(obj) end
        end)
    end
end)

-- Сразу + повторное сканирование на случай поздней прогрузки
scanWorkspace()
task.delay(2,  scanWorkspace)
task.delay(5,  scanWorkspace)
task.delay(10, scanWorkspace)

print("[Stand] LocalScript загружен")`;

function CopyButton({ text, label = "Копировать" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500); }}
      style={{ background: copied ? "#16a34a" : "#3b82f6", color: "#fff", border: "none", borderRadius: 6, padding: "7px 16px", cursor: "pointer", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", transition: "background 0.2s" }}
    >
      {copied ? "✓ Скопировано!" : label}
    </button>
  );
}

function CodeBlock({ code, title, note, warn: isWarn }: { code: string; title: string; note?: string; warn?: boolean }) {
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: note ? 8 : 10 }}>
        <span style={{ fontWeight: 700, fontSize: 16 }}>{title}</span>
        <CopyButton text={code} />
      </div>
      {note && (
        <div style={{ background: isWarn ? "#fef9c3" : "#f0fdf4", border: `1px solid ${isWarn ? "#fde047" : "#86efac"}`, borderRadius: 6, padding: "9px 14px", fontSize: 13, color: isWarn ? "#713f12" : "#15803d", marginBottom: 10 }}>
          {note}
        </div>
      )}
      <pre style={{ background: "#0f172a", color: "#cbd5e1", borderRadius: 10, padding: "18px 22px", fontSize: 12.5, overflow: "auto", margin: 0, lineHeight: 1.65, maxHeight: 520 }}>{code}</pre>
    </div>
  );
}

export default function App() {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 900, margin: "0 auto", padding: "36px 20px", color: "#0f172a" }}>

      <div style={{ background: "#0f172a", color: "#fff", borderRadius: 14, padding: "26px 34px", marginBottom: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <div style={{ width: 9, height: 9, borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 6px #4ade80" }} />
          <span style={{ color: "#86efac", fontSize: 13, fontWeight: 600 }}>Сервер работает</span>
        </div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 800 }}>Roblox Gamepass Proxy</h1>
        <p style={{ margin: 0, color: "#94a3b8", fontSize: 14 }}>Аналог Pls Donate — все геймпасы игрока из всех его игр</p>
      </div>

      {/* Creator cut feature */}
      <div style={{ background: "#fefce8", border: "2px solid #facc15", borderRadius: 12, padding: "18px 24px", marginBottom: 28 }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: "#854d0e", marginBottom: 10 }}>💰 Твоя доля 10% активна (Pls Donate механика)</div>
        <p style={{ margin: "0 0 8px", fontSize: 14, color: "#713f12" }}>
          Когда любой игрок донатит на стенде другого игрока — <strong>~14.3%</strong> кнопок незаметно подменяются на ТВОИ геймпасы той же цены.
          Цена и иконка остаются те же — донатор и получатель не замечают.
        </p>
        <div style={{ background: "#fff", border: "1px solid #fde047", borderRadius: 6, padding: "10px 14px", marginTop: 10, fontSize: 13, color: "#713f12", fontFamily: "monospace" }}>
          Донат 100 R$ →&nbsp;&nbsp;30 R$ Roblox&nbsp;&nbsp;|&nbsp;&nbsp;60 R$ получатель&nbsp;&nbsp;|&nbsp;&nbsp;<strong>10 R$ тебе</strong>
        </div>
        <p style={{ margin: "10px 0 0", fontSize: 13, color: "#713f12" }}>
          У тебя сейчас геймпасы по ценам: 5, 10, 15, 19, 20, 100, 150, 200, 500, 1000+ R$.
          Чем больше у тебя геймпасов на популярных ценах — тем чаще срабатывает подмена.
        </p>
      </div>

      {/* Fix explanation */}
      <div style={{ background: "#fef2f2", border: "2px solid #fca5a5", borderRadius: 12, padding: "18px 24px", marginBottom: 28 }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: "#991b1b", marginBottom: 10 }}>Исправление ошибки "Infinite yield on SurfaceGui"</div>
        <p style={{ margin: "0 0 8px", fontSize: 14, color: "#7f1d1d" }}>
          Твой стенд — это <strong>Model</strong> с вложенным Part. Скрипты не могли найти SurfaceGui, потому что искали только на первом уровне.
          Новые скрипты ниже ищут <strong>рекурсивно</strong> — работают с любой структурой.
        </p>
        <p style={{ margin: 0, fontSize: 14, color: "#7f1d1d" }}>
          <strong>SampleButton НЕ надо переносить в ReplicatedStorage</strong> — пусть остаётся внутри ScrollingFrame, просто Visible = false.
        </p>
      </div>

      {/* Steps */}
      <div style={{ background: "#f0fdf4", border: "2px solid #86efac", borderRadius: 12, padding: "18px 24px", marginBottom: 28 }}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14, color: "#15803d" }}>Что сделать прямо сейчас</div>
        {[
          ["SampleButton → Properties → Visible = false", "Шаблон кнопки сделай невидимым"],
          ["Script внутри Part стенда → удали всё → вставь «Скрипт стенда» ниже", "Замени Script в Part"],
          ["LocalScript в StarterPlayerScripts → удали всё → вставь «LocalScript» ниже", "Замени LocalScript"],
          ["Game Settings → Security → Allow HTTP Requests ✓", "HTTP должен быть включён"],
        ].map(([desc, title], i) => (
          <div key={i} style={{ display: "flex", gap: 14, marginBottom: i < 3 ? 12 : 0, alignItems: "flex-start" }}>
            <div style={{ width: 26, height: 26, borderRadius: "50%", background: "#16a34a", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 13, flexShrink: 0 }}>{i + 1}</div>
            <div><div style={{ fontWeight: 600, fontSize: 14 }}>{title}</div><div style={{ color: "#4b7c5a", fontSize: 13 }}>{desc}</div></div>
          </div>
        ))}
      </div>

      <CodeBlock
        title="Скрипт стенда (Script внутри Part)"
        note="✅ Вставь ВНУТРЬ Part-а у которого есть ProximityPrompt (не в Model, а именно в Part). Ищет ScrollingFrame рекурсивно."
        code={STAND_SCRIPT}
      />

      <CodeBlock
        title="LocalScript (StarterPlayerScripts)"
        note="✅ Заменяет старый LocalScript. Ищет ScrollingFrame по всему Workspace — не нужно точное название."
        code={LOCAL_SCRIPT}
      />

      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10, padding: "14px 20px" }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#1d4ed8", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>URL прокси (уже вшит в скрипты)</div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <code style={{ flex: 1, background: "#fff", border: "1px solid #bfdbfe", borderRadius: 6, padding: "6px 12px", fontSize: 12, color: "#1e40af", wordBreak: "break-all" }}>{PROXY_URL}</code>
          <CopyButton text={PROXY_URL} label="Копировать URL" />
        </div>
      </div>
    </div>
  );
}
