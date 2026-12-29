/**
 * Production PM2 Cluster Configuration for CampusCore ERP
 * Usage on multi-vCPU Lightsail / EC2 nodes:
 *   PM2_INSTANCES=max pm2 startOrReload ecosystem.config.cjs --update-env
 */
module.exports = {
  apps: [
    {
      name: "campuscore",
      script: "node_modules/.bin/next",
      args: "start -p 3000",
      instances: process.env.PM2_INSTANCES || "1",
      exec_mode: process.env.PM2_INSTANCES && process.env.PM2_INSTANCES !== "1" ? "cluster" : "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "900M",
      kill_timeout: 5000,
      wait_ready: false,
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
    },
  ],
};
