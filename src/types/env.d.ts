// src/types/env.d.ts
// Node.js 环境变量类型定义

declare namespace NodeJS {
  interface ProcessEnv {
    // 企业微信
    WECOM_CORP_ID: string;
    WECOM_AGENT_ID: string;
    WECOM_SECRET: string;
    WECOM_AGENT_USERID: string;
    WECOM_TOKEN: string;
    WECOM_ENCODING_KEY: string;

    // Supabase
    SUPABASE_URL: string;
    SUPABASE_SERVICE_KEY: string;

    // OCR 配置
    OCR_PROVIDER: 'tencent' | 'aliyun' | 'huawei';
    OCR_FALLBACK?: 'tencent' | 'aliyun' | 'huawei';

    // 腾讯云
    TENCENT_SECRET_ID: string;
    TENCENT_SECRET_KEY: string;
    TENCENT_REGION: string;

    // 阿里云
    ALIYUN_ACCESS_KEY: string;
    ALIYUN_ACCESS_SECRET: string;
    ALIYUN_REGION: string;

    // 华为云
    HUAWEI_AK: string;
    HUAWEI_SK: string;
    HUAWEI_REGION: string;
    HUAWEI_PROJECT_ID: string;

    // 报价单 OCR
    QUOTE_OCR_PROVIDER: 'tencent_general' | 'paddle' | 'umiocr';
    PADDLE_OCR_URL?: string;
    UNIOCR_URL?: string;

    // 系统配置
    PORT?: string;
    ADMIN_TOKEN: string;
    QUOTE_TIMEOUT_MINUTES?: string;
    NODE_ENV: 'development' | 'production' | 'test';
  }
}