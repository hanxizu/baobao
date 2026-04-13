export interface WecomMessage {
  ToUserName: string;
  FromUserName: string;
  CreateTime: number;
  MsgType: string;
  Content?: string;
  MediaId?: string;
  PicUrl?: string;
  Event?: string;
  EventKey?: string;
  AgentID?: number;
  // 群聊相关
  GroupId?: string;
  // 解密后的原始 XML 字符串（调试用）
  rawXml?: string;
}

export interface WecomTextMessage extends WecomMessage {
  MsgType: 'text';
  Content: string;
}

export interface WecomImageMessage extends WecomMessage {
  MsgType: 'image';
  MediaId: string;
  PicUrl: string;
}

export interface WecomEventMessage extends WecomMessage {
  MsgType: 'event';
  Event: 'subscribe' | 'unsubscribe' | 'click' | 'view';
  EventKey?: string;
}

// 企微 API 响应类型
export interface WecomTokenResponse {
  errcode: number;
  errmsg: string;
  access_token: string;
  expires_in: number;
}

export interface WecomMediaResponse {
  errcode: number;
  errmsg: string;
  type: string;
  media_id: string;
  created_at: string;
}

// 企微发送消息请求体
export interface WecomSendTextRequest {
  touser?: string;
  msgtype: 'text';
  text: {
    content: string;
  };
}

export interface WecomSendImageRequest {
  touser?: string;
  msgtype: 'image';
  image: {
    media_id: string;
  };
}

// Webhook 发送格式
export interface WebhookTextRequest {
  msgtype: 'text';
  text: {
    content: string;
    mentioned_list?: string[];
  };
}

export interface WebhookImageRequest {
  msgtype: 'image';
  image: {
    base64: string;
    md5: string;
  };
}