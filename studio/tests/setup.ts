import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => cleanup());
// jsdom has no scroll viewport; the browser suite exercises actual scroll restoration.
Object.defineProperty(window, 'scrollTo', { value: () => undefined, configurable: true });
