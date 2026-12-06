'use client';

import { createContext, useContext, type ReactNode } from 'react';

export interface WebSignInMethods {
  google: boolean;
  apple: boolean;
  email: boolean;
}

const DEFAULT_WEB_SIGN_IN_METHODS: WebSignInMethods = {
  google: false,
  apple: false,
  email: false,
};

const WebSignInMethodsContext = createContext<WebSignInMethods>(DEFAULT_WEB_SIGN_IN_METHODS);

export function WebSignInMethodsProvider({
  methods,
  children,
}: {
  methods: WebSignInMethods;
  children: ReactNode;
}) {
  return (
    <WebSignInMethodsContext.Provider value={methods}>
      {children}
    </WebSignInMethodsContext.Provider>
  );
}

/** Server-enabled web sign-in providers (capability flags only). */
export function useWebSignInMethods(): WebSignInMethods {
  return useContext(WebSignInMethodsContext);
}
