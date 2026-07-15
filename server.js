import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import fetch from "node-fetch";
import { weatherCache } from "./cache/weather-cache.js";
// Inisialisasi server
const server = new Server(
  {
    name: "weather-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Fungsi untuk fetch weather dengan cache
async function getWeatherWithCache(city) {
  // Cek cache dulu
  const cached = weatherCache.get(city);
  if (cached) {
    return cached;
  }

  // Kalo gak ada di cache, ambil dari API
  console.error(`🌐 FETCH FROM API: ${city}...`);
  const url = `https://wttr.in/${city}?format=%C+%t+%w+%h+%p&lang=id`;
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error(`Kota "${city}" tidak ditemukan!`);
  }
  
  const data = await response.text();
  
  // Simpan ke cache
  weatherCache.set(city, data);
  
  return data;
}

// Daftarkan tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "get_weather",
      description: "Dapatkan informasi cuaca terkini untuk suatu kota (tanpa API key)",
      inputSchema: {
        type: "object",
        properties: {
          city: {
            type: "string",
            description: "Nama kota (contoh: Jakarta, Bandung, Surabaya, London)",
          },
        },
        required: ["city"],
      },
    },
    {
      name: "get_forecast",
      description: "Dapatkan prakiraan cuaca 3 hari ke depan (tanpa API key)",
      inputSchema: {
        type: "object",
        properties: {
          city: {
            type: "string",
            description: "Nama kota",
          },
        },
        required: ["city"],
      },
    },
    {
      name: "get_weather_emoji",
      description: "Dapatkan emoji cuaca untuk suatu kota",
      inputSchema: {
        type: "object",
        properties: {
          city: {
            type: "string",
            description: "Nama kota",
          },
        },
        required: ["city"],
      },
    },
  ],
}));

// Eksekusi tools
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  // TOOL 1: Get Weather (pake wttr.in)
  if (name === "get_weather") {
    const city = args?.city || "Jakarta";

    try {
      const data = await getWeatherWithCache(city);
      
      // Parse data dari wttr.in
      // Format: "Partly cloudy +27°C 15 km/h 65% 1010 hPa"
      const parts = data.trim().split(/\s+/);
      const condition = parts.slice(0, -4).join(' ');
      const temp = parts[parts.length - 4];
      const wind = parts[parts.length - 3];
      const humidity = parts[parts.length - 2];
      const pressure = parts[parts.length - 1];

      // Dapetin emoji
      const emoji = getWeatherEmojiFromCondition(condition);

      const message = `
🌤️ CUACA DI ${city.toUpperCase()}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${emoji} Kondisi: ${condition}
🌡️ Suhu: ${temp}
💨 Angin: ${wind}
💧 Kelembaban: ${humidity}
📊 Tekanan: ${pressure}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🕐 Update: ${new Date().toLocaleString('id-ID')}
📡 Sumber: wttr.in (gratis, tanpa API key)
      `.trim();

      return {
        content: [
          {
            type: "text",
            text: message,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `❌ Gagal mendapatkan cuaca: ${error.message}\n💡 Coba kota lain atau periksa koneksi internet.`,
          },
        ],
        isError: true,
      };
    }
  }

  // TOOL 2: Get Forecast (pake wttr.in)
  if (name === "get_forecast") {
    const city = args?.city || "Jakarta";

    try {
      // Wttr.in forecast - 3 hari
      const url = `https://wttr.in/${city}?format=%C+%t+%w+%h+%p&lang=id&days=3`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Kota "${city}" tidak ditemukan!`);
      }
      
      const data = await response.text();
      
      // Parse data (format simpel)
      const lines = data.split('\n').filter(line => line.trim());
      
      let message = `📅 PRAKIRAAN CUACA 3 HARI - ${city.toUpperCase()}\n`;
      message += '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n';
      
      // Ambil 3 hari pertama
      const forecasts = lines.slice(0, 3);
      forecasts.forEach((line, index) => {
        const parts = line.trim().split(/\s+/);
        const condition = parts.slice(0, -4).join(' ');
        const temp = parts[parts.length - 4];
        const wind = parts[parts.length - 3];
        const humidity = parts[parts.length - 2];
        
        const date = new Date();
        date.setDate(date.getDate() + index);
        const dateStr = date.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long'
        });
        
        const emoji = getWeatherEmojiFromCondition(condition);
        
        message += `\n${index + 1}. ${dateStr}\n`;
        message += `   ${emoji} ${condition}\n`;
        message += `   🌡️ ${temp}  |  💨 ${wind}\n`;
        message += `   💧 ${humidity}\n`;
      });
      
      message += '\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
      message += `\n🕐 Update: ${new Date().toLocaleString('id-ID')}`;
      message += '\n📡 Sumber: wttr.in (gratis, tanpa API key)';

      return {
        content: [
          {
            type: "text",
            text: message,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `❌ Gagal mendapatkan prakiraan: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }

  // TOOL 3: Get Weather Emoji
  if (name === "get_weather_emoji") {
    const city = args?.city || "Jakarta";

    try {
      const url = `https://wttr.in/${city}?format=%C&lang=id`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Kota "${city}" tidak ditemukan!`);
      }
      
      const condition = await response.text();
      const emoji = getWeatherEmojiFromCondition(condition.trim());

      const message = `
🎨 EMOJI CUACA UNTUK ${city.toUpperCase()}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Kondisi: ${condition.trim()}
Emoji: ${emoji}

${getWeatherAdvice(condition.trim())}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      `.trim();

      return {
        content: [
          {
            type: "text",
            text: message,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `❌ Gagal mendapatkan emoji: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }

  throw new Error(`Tool "${name}" tidak ditemukan`);
});

// Helper: Dapatkan emoji dari kondisi cuaca
function getWeatherEmojiFromCondition(condition) {
  const lower = condition.toLowerCase();
  
  if (lower.includes('sun') || lower.includes('clear') || lower.includes('cerah')) return '☀️';
  if (lower.includes('partly') || lower.includes('berawan')) return '⛅';
  if (lower.includes('cloud') || lower.includes('mendung')) return '☁️';
  if (lower.includes('rain') || lower.includes('hujan')) return '🌧️';
  if (lower.includes('thunder') || lower.includes('petir')) return '⛈️';
  if (lower.includes('snow') || lower.includes('salju')) return '❄️';
  if (lower.includes('mist') || lower.includes('kabut')) return '🌫️';
  if (lower.includes('wind') || lower.includes('angin')) return '💨';
  if (lower.includes('hot') || lower.includes('panas')) return '🔥';
  if (lower.includes('cold') || lower.includes('dingin')) return '🥶';
  return '🌡️';
}

// Helper: Dapatkan saran dari kondisi cuaca
function getWeatherAdvice(condition) {
  const lower = condition.toLowerCase();
  
  if (lower.includes('rain') || lower.includes('hujan')) {
    return '☔️ Jangan lupa bawa payung!';
  }
  if (lower.includes('sun') || lower.includes('clear') || lower.includes('cerah')) {
    return '🕶️ Gunakan sunscreen dan kacamata hitam!';
  }
  if (lower.includes('hot') || lower.includes('panas')) {
    return '💧 Minum air putih yang cukup!';
  }
  if (lower.includes('cold') || lower.includes('dingin')) {
    return '🧥 Pakai jaket atau sweater hangat!';
  }
  if (lower.includes('wind') || lower.includes('angin')) {
    return '🧣 Waspada angin kencang!';
  }
  return '🌤️ Nikmati hari Anda!';
}

// Jalankan server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("✅ Weather MCP Server (Tanpa API Key) berhasil dijalankan!");
  console.error("📡 Tools: get_weather, get_forecast, get_weather_emoji");
  console.error("🌤️ Siap memberikan informasi cuaca GRATIS!");
}

main().catch((error) => {
  console.error("❌ Server error:", error);
  process.exit(1);
});