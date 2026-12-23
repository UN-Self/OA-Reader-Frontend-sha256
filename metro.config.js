// Metro 配置：在 Windows 上降低并发，避免 EMFILE（too many open files）
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// 允许业务图片使用 webp 资源
if (!config.resolver.assetExts.includes('webp')) {
  config.resolver.assetExts.push('webp');
}

const maxWorkersFromEnv = Number(process.env.METRO_MAX_WORKERS);
config.maxWorkers =
  Number.isFinite(maxWorkersFromEnv) && maxWorkersFromEnv > 0
    ? maxWorkersFromEnv
    : process.platform === 'win32'
      ? 1
      : 2;

// maxWorkers 只限制转换任务，静态 Web 打包的缓存 I/O 仍需单独限制。
if (process.platform === 'win32') {
  const maxCacheOperations = 32;
  let activeOperations = 0;
  const waiting = [];

  async function limitCacheOperation(operation) {
    if (activeOperations >= maxCacheOperations) {
      await new Promise((resolve) => waiting.push(resolve));
    } else {
      activeOperations += 1;
    }

    try {
      return await operation();
    } finally {
      const next = waiting.shift();
      if (next) {
        next();
      } else {
        activeOperations -= 1;
      }
    }
  }

  for (const store of config.cacheStores) {
    const get = store.get.bind(store);
    const set = store.set.bind(store);
    store.get = (key) => limitCacheOperation(() => get(key));
    store.set = (key, value) => limitCacheOperation(() => set(key, value));
  }
}

module.exports = config;
