import crypto from 'crypto';
import xml2js from 'xml2js';
import { logger } from './logger.js';

const parser = new xml2js.Parser({ explicitArray: false });
const builder = new xml2js.Builder({ headless: true });

export function verifySignature(
  token: string,
  timestamp: string,
  nonce: string,
  echostr: string,
  signature: string
): boolean {
  const arr = [token, timestamp, nonce, echostr].sort();
  const str = arr.join('');
  const sha1 = crypto.createHash('sha1').update(str).digest('hex');
  return sha1 === signature;
}

export function decryptMessage(
  encodingKey: string,
  encryptedMsg: string
): Promise<{ message: string; id: string }> {
  return new Promise((resolve, reject) => {
    try {
      // Base64 解码 AES Key
      const aesKey = Buffer.from(encodingKey + '=', 'base64');
      
      // Base64 解码消息
      const encrypted = Buffer.from(encryptedMsg, 'base64');
      
      // AES-256-CBC 解密
      const decipher = crypto.createDecipheriv('aes-256-cbc', aesKey, aesKey.slice(0, 16));
      decipher.setAutoPadding(false);
      
      let decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
      
      // 去除 PKCS#7 填充
      const pad = decrypted[decrypted.length - 1];
      decrypted = decrypted.slice(0, decrypted.length - pad);
      
      // 解析：前 16 字节随机串，4 字节消息长度，然后是消息内容，最后是 CorpId
      const content = decrypted.slice(16);
      const length = content.readUInt32BE(0);
      const message = content.slice(4, 4 + length).toString('utf8');
      const id = content.slice(4 + length).toString('utf8');
      
      resolve({ message, id });
    } catch (error) {
      reject(error);
    }
  });
}

export function encryptMessage(
  encodingKey: string,
  message: string,
  corpId: string
): string {
  const aesKey = Buffer.from(encodingKey + '=', 'base64');
  
  // 随机 16 字节
  const random = crypto.randomBytes(16);
  
  // 消息长度
  const msgBuffer = Buffer.from(message, 'utf8');
  const lengthBuffer = Buffer.alloc(4);
  lengthBuffer.writeUInt32BE(msgBuffer.length, 0);
  
  // 拼接：随机 + 长度 + 消息 + CorpId
  const raw = Buffer.concat([
    random,
    lengthBuffer,
    msgBuffer,
    Buffer.from(corpId, 'utf8'),
  ]);
  
  // PKCS#7 填充
  const pad = 32 - (raw.length % 32);
  const padded = Buffer.concat([raw, Buffer.alloc(pad, pad)]);
  
  // AES-256-CBC 加密
  const cipher = crypto.createCipheriv('aes-256-cbc', aesKey, aesKey.slice(0, 16));
  cipher.setAutoPadding(false);
  const encrypted = Buffer.concat([cipher.update(padded), cipher.final()]);
  
  return encrypted.toString('base64');
}

export async function parseXmlMessage(xml: string): Promise<any> {
  try {
    return await parser.parseStringPromise(xml);
  } catch (error) {
    logger.error('Failed to parse XML', { error });
    throw error;
  }
}

export function buildXmlResponse(data: any): string {
  return builder.buildObject(data);
}