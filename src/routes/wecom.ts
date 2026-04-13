import { Hono } from 'hono';
import { verifySignature, decryptMessage, parseXmlMessage } from '../utils/wecom-crypto.js';
import { handleSubscribe } from '../handlers/on-subscribe.js';
import { handleText } from '../handlers/on-text.js';
import { handleImage } from '../handlers/on-image.js';
import { handleQuoteImage } from '../handlers/on-quote-image.js';
import { logger } from '../utils/logger.js';

const wecom = new Hono();

// GET：URL 验证
wecom.get('/callback', async (c) => {
  const { msg_signature, timestamp, nonce, echostr } = c.req.query();
  const token = process.env.WECOM_TOKEN!;
  const encodingKey = process.env.WECOM_ENCODING_KEY!;

  logger.info('Wecom callback verification', { timestamp, nonce });

  try {
    // 验证签名
    const isValid = verifySignature(token, timestamp, nonce, echostr, msg_signature);
    if (!isValid) {
      logger.error('Signature verification failed');
      return c.text('Invalid signature', 403);
    }

    // 解密 echostr
    const decrypted = await decryptMessage(encodingKey, echostr);
    
    logger.info('Wecom callback verified');
    return c.text(decrypted.message);
  } catch (error) {
    logger.error('Verification error', { error });
    return c.text('Error', 500);
  }
});

// POST：接收消息
wecom.post('/callback', async (c) => {
  const { msg_signature, timestamp, nonce } = c.req.query();
  const token = process.env.WECOM_TOKEN!;
  const encodingKey = process.env.WECOM_ENCODING_KEY!;
  const corpId = process.env.WECOM_CORP_ID!;

  try {
    const body = await c.req.text();
    
    // 解析 XML
    const xmlData = await parseXmlMessage(body);
    const encrypt = xmlData.xml?.Encrypt;
    
    if (!encrypt) {
      logger.error('No encrypted content in message');
      return c.text('Bad request', 400);
    }

    // 验证签名
    const isValid = verifySignature(token, timestamp, nonce, encrypt, msg_signature);
    if (!isValid) {
      logger.error('Message signature verification failed');
      return c.text('Invalid signature', 403);
    }

    // 解密消息
    const decrypted = await decryptMessage(encodingKey, encrypt);
    const msgXml = await parseXmlMessage(decrypted.message);
    const msg = msgXml.xml;

    logger.info('Received wecom message', { 
      msgType: msg.MsgType, 
      from: msg.FromUserName,
      event: msg.Event 
    });

    // 根据消息类型分发
    if (msg.Event === 'subscribe') {
      return await handleSubscribe(c, msg);
    }

    if (msg.MsgType === 'text') {
      return await handleText(c, msg);
    }

    if (msg.MsgType === 'image') {
      // 判断是客户发的资料图片还是渠道发的报价单
      // 简单判断：如果是群聊消息，视为报价单；否则是客户资料
      if (msg.GroupId) {
        return await handleQuoteImage(c, msg);
      } else {
        return await handleImage(c, msg);
      }
    }

    // 其他消息类型直接返回 ok
    return c.text('ok');
  } catch (error) {
    logger.error('Message processing error', { error });
    return c.text('Error', 500);
  }
});

export default wecom;