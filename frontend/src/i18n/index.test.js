import { changeLanguage, countLabel, t } from "./index";
import en from "./en.json";
import ru from "./ru.json";

afterEach(() => changeLanguage("az"));

test("English and Russian cover the same messages and preserve placeholders", () => {
  const keys = dictionary => Object.keys(dictionary).filter(key => !key.endsWith(".few"));
  expect(keys(ru).sort()).toEqual(keys(en).sort());
  const tokens = text => (text.match(/\{\w+\}/g) || []).sort();
  for (const dictionary of [en, ru]) {
    for (const [key, translation] of Object.entries(dictionary)) {
      expect(tokens(translation)).toEqual(tokens(key));
    }
  }
});

test("language choice updates the document and survives navigation", () => {
  changeLanguage("ru");
  expect(document.documentElement.lang).toBe("ru");
  expect(localStorage.getItem("cray-language")).toBe("ru");
  expect(countLabel("avtomobil", 21)).toBe("21 автомобиль");
  expect(countLabel("avtomobil", 22)).toBe("22 автомобиля");
  expect(countLabel("avtomobil", 11)).toBe("11 автомобилей");
  changeLanguage("en");
  expect(countLabel("avtomobil", 1)).toBe("1 vehicle");
  expect(t("{count} km qalıb", { count: 42 })).toBe("42 km left");
  changeLanguage("az");
  expect(t("Dashboard")).toBe("İcmal");
  expect(t("Avtomobillər")).toBe("Avtomobillər");
});
