import axios from 'axios';
import crypto from 'crypto';
import { logger } from '../utils/logger.js';

interface TokenCache {
  token: string;
  expiresAt: number;
}

let tokenCache: TokenCache | null = null;

export const wecomApi = {
  // 获取 access_token（带缓存）
  async getToken(): Promise<string> {
    if (tokenCache && Date.now() < tokenCache.expiresAt) {
      return tokenCache.token;
    }

    const corpId = process.env.WECOM_CORP_ID;
    const secret = process.env.WECOM_SECRET;

    if (!corpId || !secret) {
      throw new Error('Missing WECOM_CORP_ID or WECOM_SECRET');
    }

    const response = await axios.get(
      `https://qyapi.weixin.qq.com/cgi-bin/gettoken?corpid=${corpId}&corpsecret=${secret}`
    );

    if (response.data.errcode !== 0) {
      throw new Error(`Failed to get token: ${response.data.errmsg}`);
    }

    tokenCache = {
      token: response.data.access_token,
      expiresAt: Date.now() + (response.data.expires_in - 60) * 1000,
    };

    logger.info('Wecom token refreshed');
    return tokenCache.token;
  },

  // 发送文本消息给客户
  async sendText(userId: string, content: string): Promise<void> {
    const token = await this.getToken();
    const response = await axios.post(
      `https://qyapi.weixin.qq.com/cgi-bin/message/send?access_token=${token}`,
      {
        touser: userId,
        msgtype: 'text',
        agentid: Number(process.env.WECOM_AGENT_ID),
        text: { content },
      }
    );

    if (response.data.errcode !== 0) {
      logger.error('Failed to send text', { userId, errcode: response.data.errcode, errmsg: response.data.errmsg });
      throw new Error(`Failed to send text: ${response.data.errmsg}`);
    }

    logger.info('Text sent', { userId, contentLength: content.length });
  },

  // 发送图片消息给客户（需要先上传获取 media_id）
  async sendImage(userId: string, buffer: Buffer): Promise<void> {
    const token = await this.getToken();

    // 1. 上传图片获取 media_id
    const formData = new FormData();
    formData.append('media', new Blob([buffer]), 'image.jpg');

    const uploadResponse = await axios.post(
      `https://qyapi.weixin.qq.com/cgi-bin/media/upload?access_token=${token}&type=image`,
      formData
    );

    if (uploadResponse.data.errcode !== 0) {
      throw new Error(`Failed to upload image: ${uploadResponse.data.errmsg}`);
    }

    const mediaId = uploadResponse.data.media_id;

    // 2. 发送图片
    const sendResponse = await axios.post(
      `https://qyapi.weixin.qq.com/cgi-bin/message/send?access_token=${token}`,
      {
        touser: userId,
        msgtype: 'image',
        agentid: Number(process.env.WECOM_AGENT_ID),
        image: { media_id: mediaId },
      }
    );

    if (sendResponse.data.errcode !== 0) {
      logger.error('Failed to send image', { userId, errcode: sendResponse.data.errcode });
    }
  },

  // 下载媒体文件到内存
  async downloadMedia(mediaId: string): Promise<Buffer> {
    const token = await this.getToken();
    const response = await axios.get(
      `https://qyapi.weixin.qq.com/cgi-bin/media/get?access_token=${token}&media_id=${mediaId}`,
      { responseType: 'arraybuffer' }
    );

    return Buffer.from(response.data);
  },

  // 修改客户备注名
  async updateRemark(userId: string, remark: string): Promise<void> {
    const token = await this.getToken();
    const response = await axios.post(
      `https://qyapi.weixin.qq.com/cgi-bin/externalcontact/remark?access_token=${token}`,
      {
        userid: process.env.WECOM_AGENT_USERID,
        external_userid: userId,
        remark,
      }
    );

    if (response.data.errcode !== 0) {
      logger.warn('Failed to update remark', { userId, remark, errcode: response.data.errcode });
      // 不抛异常，备注失败不影响主流程
    } else {
      logger.info('Remark updated', { userId, remark });
    }
  },

  // 通过 Webhook 发送文本到群
  async sendTextToWebhook(webhookUrl: string, content: string): Promise<void> {
    const response = await axios.post(webhookUrl, {
      msgtype: 'text',
      text: { content },
    });

    if (response.data.errcode !== 0) {
      logger.error('Failed to send webhook text', { errcode: response.data.errcode });
      throw new Error(`Webhook failed: ${response.data.errmsg}`);
    }

    logger.info('Webhook text sent');
  },

  // 通过 Webhook 发送图片到群
  async sendImageToWebhook(webhookUrl: string, base64: string, md5: string): Promise<void> {
    const response = await axios.post(webhookUrl, {
      msgtype: 'image',
      image: { base64, md5 },
    });

    if (response.data.errcode !== 0) {
      logger.error('Failed to send webhook image', { errcode: response.data.errcode });
      throw new Error(`Webhook failed: ${response.data.errmsg}`);
    }

    logger.info('Webhook image sent');
  },
};