const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// API Proxy configuration - routes /api/* to backend server
config.server = {
  ...config.server,
  proxy: {
    "/api": {
      target: "http://localhost:5001",
      changeOrigin: true,
      secure: false,
    },
  },
};

module.exports = config;
