type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  [key: string]: unknown;
}

const isDev = process.env.NODE_ENV !== 'production';

function formatLog(entry: LogEntry): string {
  if (isDev) {
    // 开发环境：彩色可读输出
    const color = {
      debug: '\x1b[36m', // cyan
      info: '\x1b[32m',  // green
      warn: '\x1b[33m',  // yellow
      error: '\x1b[31m', // red
    }[entry.level];
    const reset = '\x1b[0m';
    const { timestamp, level, message, ...rest } = entry;
    const restStr = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : '';
    return `${color}[${timestamp}] ${level.toUpperCase()}:${reset} ${message}${restStr}`;
  }
  // 生产环境：JSON 格式，便于日志收集
  return JSON.stringify(entry);
}

function createLogEntry(level: LogLevel, message: string, meta?: Record<string, unknown>): LogEntry {
  return {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  };
}

export const logger = {
  debug: (message: string, meta?: Record<string, unknown>) => {
    if (isDev) {
      console.debug(formatLog(createLogEntry('debug', message, meta)));
    }
  },
  info: (message: string, meta?: Record<string, unknown>) => {
    console.info(formatLog(createLogEntry('info', message, meta)));
  },
  warn: (message: string, meta?: Record<string, unknown>) => {
    console.warn(formatLog(createLogEntry('warn', message, meta)));
  },
  error: (message: string, meta?: Record<string, unknown>) => {
    console.error(formatLog(createLogEntry('error', message, meta)));
  },
};

export default logger;