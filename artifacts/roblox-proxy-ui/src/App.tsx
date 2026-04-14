function App() {
  const domain = window.location.origin;
  const endpoint = `${domain}/api/roblox/gamepasses/:userId`;

  const luaCode = `local HttpService = game:GetService("HttpService")

-- URL вашего прокси-сервера
local SERVER_URL = "${domain}/api/roblox/gamepasses/"

local function getGamepasses(userId)
    local ok, resp = pcall(function()
        return HttpService:GetAsync(SERVER_URL .. tostring(userId))
    end)
    if not ok then
        warn("Ошибка запроса:", resp)
        return {}
    end
    local data = HttpService:JSONDecode(resp)
    return data.gamepasses or {}
end

-- Вызывается когда игрок занимает стенд (Claim)
local function onStandClaimed(userId)
    local gamepasses = getGamepasses(userId)
    for i, pass in ipairs(gamepasses) do
        print(pass.gamepassId, pass.name, pass.price)
        -- Используйте pass.iconImageUrl для иконки кнопки
    end
end`;

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 800, margin: "0 auto", padding: "40px 20px", color: "#1a1a1a" }}>
      <div style={{ background: "#1a1a2e", color: "#fff", borderRadius: 12, padding: "32px 40px", marginBottom: 32 }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>Roblox Gamepass Proxy</h1>
        <p style={{ margin: "12px 0 0", color: "#a0aec0", fontSize: 16 }}>
          Прокси-сервер для получения геймпассов игрока Roblox (аналог Pls Donate)
        </p>
      </div>

      <section style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 12 }}>Эндпоинт</h2>
        <div style={{ background: "#f4f4f4", borderRadius: 8, padding: "14px 20px", fontFamily: "monospace", fontSize: 14, wordBreak: "break-all" }}>
          <span style={{ color: "#16a34a", fontWeight: 600 }}>GET</span>{"  "}
          {endpoint}
        </div>
      </section>

      <section style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 12 }}>Пример ответа</h2>
        <pre style={{ background: "#f4f4f4", borderRadius: 8, padding: "16px 20px", fontSize: 13, overflow: "auto", margin: 0 }}>{`{
  "userId": 123456,
  "gamepasses": [
    {
      "gamepassId": 111,
      "name": "VIP",
      "price": 100,
      "iconImageUrl": "https://www.roblox.com/...",
      "purchaseUrl": "https://www.roblox.com/game-pass/111/redirect",
      "gameName": "My Game",
      "rootPlaceId": 333
    }
  ]
}`}</pre>
      </section>

      <section style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 12 }}>Lua-скрипт для Roblox Studio</h2>
        <p style={{ color: "#555", marginTop: 0, marginBottom: 12 }}>
          Вставьте в <strong>ServerScript</strong> (ServerScriptService). Включите HTTP-запросы: <em>Game Settings → Security → Allow HTTP Requests ✓</em>
        </p>
        <pre style={{ background: "#1a1a2e", color: "#e2e8f0", borderRadius: 8, padding: "16px 20px", fontSize: 13, overflow: "auto", margin: 0 }}>{luaCode}</pre>
      </section>

      <section>
        <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 12 }}>Поля геймпасса</h2>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ background: "#f4f4f4" }}>
              <th style={{ padding: "10px 14px", textAlign: "left", borderBottom: "2px solid #e2e8f0" }}>Поле</th>
              <th style={{ padding: "10px 14px", textAlign: "left", borderBottom: "2px solid #e2e8f0" }}>Описание</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["gamepassId", "ID геймпасса для отображения кнопки покупки"],
              ["name", "Название геймпасса"],
              ["price", "Цена в робуксах (null = бесплатно)"],
              ["iconImageUrl", "URL иконки для кнопки стенда"],
              ["purchaseUrl", "Ссылка на страницу покупки"],
              ["gameName", "Название игры, которой принадлежит геймпасс"],
            ].map(([field, desc], i) => (
              <tr key={field} style={{ background: i % 2 === 0 ? "#fff" : "#f9f9f9" }}>
                <td style={{ padding: "10px 14px", fontFamily: "monospace", color: "#2563eb", borderBottom: "1px solid #e2e8f0" }}>{field}</td>
                <td style={{ padding: "10px 14px", color: "#444", borderBottom: "1px solid #e2e8f0" }}>{desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export default App;
