require('dotenv').config()

const { createApp } = require('./app')

const port = Number(process.env.PORT || 4000)

const app = createApp()

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`[kinesic-server] listening on http://localhost:${port}`)
})
