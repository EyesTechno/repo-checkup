import { isTest } from "../src/path-helpers.js";

const LOCAL = /^\s*(?:(?:-e|--editable)[\s=]+)?(?:([\w.-]+)(?:\[[^\]]*\])?\s*@\s*)?file:\/\/(\S+)/i;
// Folders of people, and the ones where Conda builds its packages. Others, such
// as /app, can exist in the image where the project is installed.
const PERSONAL =
  /^\/(Users|home|root|tmp|private|croot|work|opt\/conda|[A-Za-z]:|.*(feedstock_root|conda-bld|_work))\//;

function check({ path, lines }) {
  if (isTest(path)) return [];
  const wrong = lines.flatMap((text, i) => {
    const [, name, folder] = LOCAL.exec(text) ?? [];
    return PERSONAL.test(folder ?? "") ? [{ name, line: i + 1 }] : [];
  });
  if (!wrong.length) return [];
  const [{ name, line }] = wrong;
  const what = name ? `"${name}" comes` : "This package comes";
  const more = wrong.length > 1 ? ` The same happens with ${wrong.length - 1} more.` : "";
  return {
    file: path,
    line,
    message: `${what} from a folder of the computer where the file was made, so nobody else can install it.${more}`,
    fix:
      'Write the version instead, such as "name==1.2.3". ' +
      '"pip list --format=freeze" writes the list without folders.',
  };
}

export default {
  id: "python-local-requirement",
  title: "Python requirement that is only on someone's computer",
  severity: "error",
  files: ["**/*requirements*.{txt,in}", "**/requirements/*.{txt,in}"],
  run: ({ files }) => files.flatMap(check),
};
