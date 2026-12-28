import { render } from './engine';
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ result: await render(data) });
  } catch (e) {
    self.postMessage({ error: (e as Error).message });
  }
};
