const test = require("node:test");
const assert = require("node:assert/strict");

const properties = new Map();
global.document = { documentElement: { dataset: {}, style: { setProperty: (key, value) => properties.set(key, value) } } };
let systemChange;
global.window = { matchMedia: () => ({ matches: true, addEventListener: (_event, listener) => { systemChange = listener; } }) };
const { useTheme } = require("./.compiled/src/store/theme.js");
const { api } = require("./.compiled/src/lib/api.js");

test("Settings preserve rich-text defaults, measurement units and the actual Notes text scales", async () => {
  const previousGet = api.getSetting, previousSet = api.setSetting;
  const saved = new Map([["ui.theme", "dark"], ["ui.editorMode", "rich"], ["ui.fontSize", "lg"], ["ui.measurementUnit", "cm"]]);
  api.getSetting = async key => saved.get(key) ?? null;
  api.setSetting = async (key, value) => { saved.set(key, value); };
  try {
    await useTheme.getState().init();
    assert.equal(useTheme.getState().editorMode, "rich");
    assert.equal(useTheme.getState().measurementUnit, "cm");
    assert.equal(properties.get("--editor-font-size"), "18px");
    for (const [size, pixels] of [["sm", "14px"], ["md", "16px"], ["lg", "18px"]]) {
      useTheme.getState().setFontSize(size);
      assert.equal(properties.get("--editor-font-size"), pixels);
      assert.equal(saved.get("ui.fontSize"), size);
    }
    useTheme.getState().setEditorMode("split");
    useTheme.getState().setMeasurementUnit("px");
    useTheme.getState().setSpellcheck(true);
    useTheme.getState().setSoundEffects(false);
    assert.equal(saved.get("ui.editorMode"), "split");
    assert.equal(saved.get("ui.measurementUnit"), "px");
    assert.equal(saved.get("ui.spellcheck"), "1");
    assert.equal(saved.get("ui.soundEffects"), "0");
    useTheme.getState().setTheme("light");
    systemChange({ matches: true });
    assert.equal(document.documentElement.dataset.theme, "light");
    useTheme.getState().setTheme("system");
    assert.equal(document.documentElement.dataset.theme, "dark");
    systemChange({ matches: false });
    assert.equal(document.documentElement.dataset.theme, "light");
    assert.equal(saved.get("ui.theme"), "system");
  } finally { api.getSetting = previousGet; api.setSetting = previousSet; }
});
