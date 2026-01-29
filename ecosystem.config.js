module.exports = {
  apps: [
    {
      name: 'linkqu-frontend',
      script: 'node_modules/next/dist/bin/next',
      args: 'start',
      cwd: '/var/www/frontend',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        GOOGLE_CLIENT_ID: '427663734511-ki9el6abk1gbvg2ul9da5da58u9ga4i3.apps.googleusercontent.com',
        GOOGLE_CLIENT_SECRET: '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',
        NEXTAUTH_URL: 'https://linkqu.oedtang.app',
        NEXTAUTH_SECRET: 'apadahkepowkwk',
        NEXT_PUBLIC_API_BASE_URL: 'https://linkqu.oedtang.app'
      }
    }
  ]
};
