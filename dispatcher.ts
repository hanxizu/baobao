await wecomApi.sendTextToWebhook(config.webhookUrl, formatTaskMsg(task))
await wecomApi.sendImageToWebhook(config.webhookUrl, base64, md5)