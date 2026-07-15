// ============================================
// 🗄️ CACHE MODULE - Class-based
// ============================================

class WeatherCache {
  constructor(options = {}) {
    this.cache = new Map();
    this.duration = options.duration || 300000; // 5 menit default
    this.maxSize = options.maxSize || 100; // Maksimal 100 data
    this.hits = 0;
    this.misses = 0;
  }

  // Dapatkan data dari cache
  get(key) {
    const normalizedKey = key.toLowerCase().trim();
    
    if (this.cache.has(normalizedKey)) {
      const cached = this.cache.get(normalizedKey);
      const now = Date.now();
      
      // Cek apakah masih valid
      if (now - cached.timestamp < this.duration) {
        this.hits++;
        console.error(`📦 CACHE HIT: ${key} (${Math.round((now - cached.timestamp) / 1000)} detik yang lalu)`);
        return cached.data;
      } else {
        // Expired, hapus
        console.error(`⏰ CACHE EXPIRED: ${key}`);
        this.cache.delete(normalizedKey);
        this.misses++;
        return null;
      }
    }
    
    this.misses++;
    console.error(`❌ CACHE MISS: ${key}`);
    return null;
  }

  // Simpan data ke cache
  set(key, data) {
    const normalizedKey = key.toLowerCase().trim();
    
    // Cek ukuran cache, kalo penuh hapus yang paling tua
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
      console.error(`🗑️ CACHE FULL: Hapus data tertua (${oldestKey})`);
    }
    
    this.cache.set(normalizedKey, {
      data: data,
      timestamp: Date.now()
    });
    
    console.error(`💾 CACHE SAVED: ${key} (akan expired dalam ${this.duration/60000} menit)`);
  }

  // Hapus satu data dari cache
  delete(key) {
    const normalizedKey = key.toLowerCase().trim();
    const deleted = this.cache.delete(normalizedKey);
    if (deleted) {
      console.error(`🗑️ CACHE DELETED: ${key}`);
    }
    return deleted;
  }

  // Hapus semua cache
  clear() {
    const size = this.cache.size;
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
    console.error(`🗑️ CACHE CLEARED: ${size} data dihapus`);
    return size;
  }

  // Dapatkan status cache
  getStatus() {
    const now = Date.now();
    const items = [];
    
    for (const [key, value] of this.cache.entries()) {
      const age = Math.round((now - value.timestamp) / 1000);
      const remaining = Math.round((this.duration - (now - value.timestamp)) / 1000);
      items.push({
        key,
        age,
        remaining: Math.max(0, remaining),
        expired: remaining <= 0
      });
    }
    
    return {
      total: this.cache.size,
      maxSize: this.maxSize,
      duration: this.duration,
      durationMinutes: this.duration / 60000,
      hits: this.hits,
      misses: this.misses,
      hitRate: this.hits + this.misses > 0 
        ? Math.round((this.hits / (this.hits + this.misses)) * 100) 
        : 0,
      items
    };
  }

  // Cek apakah data ada di cache
  has(key) {
    const normalizedKey = key.toLowerCase().trim();
    if (!this.cache.has(normalizedKey)) return false;
    
    const cached = this.cache.get(normalizedKey);
    const now = Date.now();
    
    if (now - cached.timestamp < this.duration) {
      return true;
    } else {
      this.cache.delete(normalizedKey);
      return false;
    }
  }

  // Dapatkan semua keys
  keys() {
    return Array.from(this.cache.keys());
  }

  // Dapatkan ukuran cache
  size() {
    return this.cache.size;
  }
}

// Export instance singleton (biar dipake di seluruh app)
export const weatherCache = new WeatherCache({
  duration: 300000, // 5 menit
  maxSize: 100
});

// Export class juga (kalo mau bikin instance baru)
export default WeatherCache;