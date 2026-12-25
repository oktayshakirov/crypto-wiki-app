import Module from "node:module";

// The app loads pictures with require(); in tests a file name is enough.
const extensions = (Module as unknown as {
  _extensions: Record<string, (module: { exports: unknown }, file: string) => void>;
})._extensions;
extensions[".png"] = (module, file) => {
  module.exports = file;
};

// AsyncStorage uses the browser's localStorage outside a phone.
export const saved = new Map<string, string>();
Object.assign(globalThis, {
  window: {
    localStorage: {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
      removeItem: (key: string) => void saved.delete(key),
    },
  },
});
