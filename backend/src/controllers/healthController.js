import process from 'node:process'

export function getHealth(request, response) {
  response.status(200).json({
    status: 'ok',
    service: 'snapblog-backend',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
  })
}
