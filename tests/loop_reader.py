"""Reads the app's code for outside calls made on the server's own loop.

An "async def" function runs on the one loop that serves every screen. If it calls, there and
then, something that goes out to the internet or simply waits (urlopen, a socket, a
subprocess, time.sleep), everything else stands still until that returns. This reader finds
such calls by reading the source: it follows calls through the app's own files (functions,
methods of the app's own classes, names that hold one of those classes) and reports every
async function that reaches a waiting call, with the path it takes.

A function handed on as a value is not a call: `await _outside("line", client.fetch)` and
`asyncio.to_thread(client.fetch)` are the cure, and read as clean. The bodies of nested
functions and lambdas count for those, not for the function around them.

It reads names, not types, so it can be fooled both ways; where it cannot tell what a name
holds, it says nothing. tests/test_loop_stays_free.py runs it over the app.

    python3 tests/loop_reader.py [APP-FOLDER]      prints what it finds
"""
import ast
import os
import sys
from typing import Dict, List, Set, Tuple

# a call by one of these names waits on the outside world
ENDS = ("urlopen", "urlretrieve", "create_connection", "getaddrinfo", "gethostbyname", "communicate", "recv", "recvfrom")
WHOLE = ("subprocess.run", "subprocess.check_output", "subprocess.check_call", "subprocess.call", "time.sleep")

Key = Tuple[str, str]           # (module, "function" or "Class.method")


def _dotted(node) -> str:
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        base = _dotted(node.value)
        return (base + "." if base else "?.") + node.attr
    return ""


def waits(name: str) -> bool:
    return name in WHOLE or name.split(".")[-1] in ENDS


def _own_calls(fn) -> Set[str]:
    """The dotted names a function calls in its own body (not in nested functions or lambdas)."""
    found: Set[str] = set()

    def walk(node):
        for child in ast.iter_child_nodes(node):
            if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)):
                continue
            if isinstance(child, ast.Call):
                name = _dotted(child.func)
                if name:
                    found.add(name)
            walk(child)

    walk(fn)
    return found


class _Module:
    def __init__(self, source: str):
        self.funcs: Dict[str, Set[str]] = {}       # "function" or "Class.method" -> what it calls
        self.is_async: Dict[str, bool] = {}
        self.owner: Dict[str, str] = {}            # the class a function belongs to ("" for none)
        self.classes: Dict[str, List[str]] = {}    # class -> its bases, as written
        self.imports: Dict[str, str] = {}          # local name -> "module" or "module:name"
        self.made: Dict[str, str] = {}             # a name or attribute -> the class it was made from, as written
        tree = ast.parse(source)
        self._visit(tree, "", False)
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for a in node.names:
                    self.imports[a.asname or a.name.split(".")[0]] = a.name
            elif isinstance(node, ast.ImportFrom) and node.module:
                for a in node.names:
                    self.imports[a.asname or a.name] = node.module + ":" + a.name
            value, targets = None, []
            if isinstance(node, ast.Assign):
                value, targets = node.value, node.targets
            elif isinstance(node, ast.AnnAssign) and node.value is not None:
                value, targets = node.value, [node.target]
            if isinstance(value, ast.Call) and _dotted(value.func):
                for t in targets:
                    name = t.id if isinstance(t, ast.Name) else (t.attr if isinstance(t, ast.Attribute) else "")
                    if name:
                        self.made[name] = _dotted(value.func)

    def _visit(self, node, cls: str, inside: bool) -> None:
        for child in ast.iter_child_nodes(node):
            if isinstance(child, ast.ClassDef):
                self.classes[child.name] = [_dotted(b) for b in child.bases if _dotted(b)]
                self._visit(child, child.name, False)
            elif isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)):
                key = child.name if inside or not cls else cls + "." + child.name
                self.funcs[key] = self.funcs.get(key, set()) | _own_calls(child)
                self.is_async[key] = self.is_async.get(key, False) or isinstance(child, ast.AsyncFunctionDef)
                self.owner[key] = cls
                self._visit(child, cls, True)
            else:
                self._visit(child, cls, inside)


class _App:
    def __init__(self, sources: Dict[str, str]):
        self.modules: Dict[str, _Module] = {}
        for name, source in sources.items():
            try:
                self.modules[name] = _Module(source)
            except SyntaxError:
                pass
        self.why: Dict[Key, str] = {}          # a function that goes out -> the call that takes it there
        self.via: Dict[Key, Key] = {}          # ... and the app's own function that call leads to
        self._close()

    def _class(self, m: str, written: str) -> Tuple[str, str]:
        """(module, class) for a class name as written in module m, if it is one of the app's own."""
        mod, parts = self.modules[m], written.split(".")
        if len(parts) == 1:
            if written in mod.classes:
                return m, written
            target = mod.imports.get(written, "")
            if ":" in target:
                home, name = target.split(":")
                if home in self.modules and name in self.modules[home].classes:
                    return home, name
            return "", ""
        home = mod.imports.get(parts[0], "")
        if home in self.modules and parts[-1] in self.modules[home].classes:
            return home, parts[-1]
        return "", ""

    def _method(self, home: str, cls: str, name: str, depth: int = 0) -> List[Key]:
        if not home or depth > 5:
            return []
        if cls + "." + name in self.modules[home].funcs:
            return [(home, cls + "." + name)]
        found: List[Key] = []
        for base in self.modules[home].classes.get(cls, []):
            found += self._method(*self._class(home, base), name, depth + 1)
        return found

    def _leads(self, m: str, key: str, call: str) -> List[Key]:
        """Where a call written in function `key` of module m leads, in the app's own files."""
        mod, parts = self.modules[m], call.split(".")
        head, last = parts[0], parts[-1]
        if len(parts) == 1:
            if call in mod.funcs:
                return [(m, call)]
            home, cls = self._class(m, call)
            if home:
                return self._method(home, cls, "__init__")
            target = mod.imports.get(call, "")
            if ":" in target and target.split(":")[0] in self.modules:
                return [(target.split(":")[0], target.split(":")[1])]
            return []
        if len(parts) == 2 and head in ("self", "cls"):
            return self._method(m, mod.owner.get(key, ""), last) if mod.owner.get(key) else []
        imported = mod.imports.get(head, "")
        if len(parts) == 2 and imported in self.modules:
            if last in self.modules[imported].funcs:
                return [(imported, last)]
            return self._method(imported, last, "__init__") if last in self.modules[imported].classes else []
        found: List[Key] = []                  # holder.method(), self.holder.method(), module.holder.method()
        for where in [m] + ([imported] if imported in self.modules else []):
            written = self.modules[where].made.get(parts[-2], "")
            if written:
                found += self._method(*self._class(where, written), last)
        return found

    def _close(self) -> None:
        changed = True
        while changed:
            changed = False
            for m, mod in self.modules.items():
                for key, calls in mod.funcs.items():
                    if (m, key) in self.why:
                        continue
                    for call in sorted(calls):
                        if waits(call):
                            self.why[(m, key)] = call
                            break
                        through = next((k for k in self._leads(m, key, call) if k in self.why), None)
                        if through:
                            self.why[(m, key)], self.via[(m, key)] = call, through
                            break
                    changed = changed or (m, key) in self.why

    def path(self, at: Key) -> str:
        steps, seen = [], set()
        while at in self.why and at not in seen:
            seen.add(at)
            steps.append(self.why[at])
            at = self.via.get(at, ("", ""))
        return " > ".join(steps)


def goes_out(sources: Dict[str, str]) -> Dict[str, str]:
    """Every function of the app that reaches a waiting call: "module.function" -> the path there."""
    app = _App(sources)
    return {m + "." + key: app.path((m, key)) for (m, key) in app.why}


def on_the_loop(sources: Dict[str, str]) -> Dict[str, str]:
    """The async functions among them: these would hold up the server's own loop."""
    app = _App(sources)
    return {m + "." + key: app.path((m, key)) for (m, key) in app.why if app.modules[m].is_async.get(key)}


def read_app(root: str) -> Dict[str, str]:
    """The app's own Python files (the top folder, tests left out): module name -> source."""
    sources = {}
    for name in sorted(os.listdir(root)):
        if name.endswith(".py") and not name.startswith("test_"):
            with open(os.path.join(root, name), encoding="utf-8") as f:
                sources[name[:-3]] = f.read()
    return sources


if __name__ == "__main__":
    folder = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    app_sources = read_app(folder)
    held = on_the_loop(app_sources)
    print("files read:", len(app_sources), "| functions that go out or wait:", len(goes_out(app_sources)))
    print("async functions that do so on the loop:", len(held))
    for where, how in sorted(held.items()):
        print("  ", where, "|", how)
