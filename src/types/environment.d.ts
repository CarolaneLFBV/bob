declare global {
  namespace NodeJS {
    interface ProcessEnv {
      DISCORD_TOKEN: string;
      DISCORD_CLIENT_ID: string;
      MONGODB_URI: string;
      NODE_ENV: 'development' | 'production';
      BOT_MODE?: 'main' | 'clone';
      LLM_URL?: string;
      LLM_MODEL?: string;
      LLM_LOCAL_URL?: string;
      CLONE_OWNER_ID?: string;
      CLONE_OWNER_NAME?: string;
    }
  }
}

export {};
