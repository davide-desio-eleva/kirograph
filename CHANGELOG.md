# Changelog

## [Unreleased]

### Fixed

- **Symbol and wiki search no longer fail on punctuation** ([#141](https://github.com/davide-desio-eleva/kirograph/issues/141)): `;`, `#`, `<`, `|`, `=`, `@`, `$` and other characters in a query gave `fts5: syntax error`, so `kirograph context "tenant detail; audit log"` stopped with an error, and so did wiki search and `kirograph wiki lint` on a page titled with one of them. The words are quoted and the query is bound as a parameter, as memory search already does.
- **The full-text tier of symbol search returns its matches, best first** ([#142](https://github.com/davide-desio-eleva/kirograph/issues/142)): its query compared each node's `id` with the row number of the full-text index, so it matched nothing, and it had no `ORDER BY rank`. `kirograph context` got no symbols from it, and `kirograph_search` and the commands that look a symbol up (`callers`, `impact`, `path`, ...) went straight to matching names by substring. It now joins on the row number and orders by rank. Full-text matching works on word prefixes, so when it finds a match, a name that has the query only in the middle (`AppBanner` for `Banner`) is no longer among the results.

## [1.6.6] - 2026-12-31: KiroGraph Wrapped

### Added

- **`kirograph wrapped`**: the year in review of a codebase, with commits, tokens saved, most popular symbol, oddest cross-module couple, dead code to leave behind, and a codebase personality. Git activity and tokens cover the year (`--year`); the graph figures describe the current index. `--json` for the raw numbers.

## [1.6.5] - 2026-12-22: CISA KEV status, and reachability for Maven, Gradle, Kotlin and Scala

### Added

- **CISA KEV status** ([#126](https://github.com/davide-desio-eleva/kirograph/issues/126)): vulnerabilities listed in the CISA Known Exploited Vulnerabilities catalog are shown with the date CISA added them, in `kirograph vulns` (tag `[KEV]`, filter `--kev`), in the MCP vulnerability listing, in the security context warnings (`[KEV since <date>]`, listed first), and in the HTML security export (Overview count, KEV filter, badges).
- **KEV in the risk score**: a CVE listed in KEV counts as exploited, so its exploitation term is 1.0 instead of its EPSS. Risk scores of CVEs not in KEV are unchanged.
- **Reachability for Maven dependencies (Java)** ([#128](https://github.com/davide-desio-eleva/kirograph/issues/128)): a Java import is matched to its Maven dependency through the packages of the jar in the local repository (`~/.m2`), or through the `groupId` without it. Public Java methods are entry points, and a method is linked to the dependencies of the types it uses. A dependency used only from non-public Java code is `under_investigation` (reason `non_public_use`), not `not_affected`.
- **Reachability for Gradle, and for Java, Kotlin and Scala fields** ([#130](https://github.com/davide-desio-eleva/kirograph/issues/130), [#131](https://github.com/davide-desio-eleva/kirograph/issues/131)): Gradle dependencies are read from the Gradle cache. A class is linked to a dependency through the types of its fields, and a public class is an entry point.
- **Reachability for Kotlin** ([#132](https://github.com/davide-desio-eleva/kirograph/issues/132)): members are public by default; their types and called names link to the file's imports, as in Java.
- **Reachability for Scala** ([#133](https://github.com/davide-desio-eleva/kirograph/issues/133)): `def`s are extracted; Scala's default is public; selector imports (`{X => Y}`) are linked under their local names.
- **Wildcard imports and member calls in Java, Kotlin and Scala**: `import org.a.*` (Scala `org.a._`) links each type name the file uses from that package, when the jar lists a class of that name; a top-level function of that package (Kotlin `helperFn()`, Scala package-object defs) links too; `x.foo()` links to an explicit `import org.a.foo`.
- **Scala implicit conversions** (approximate): a member call (`x.doThing`, with or without parentheses) links to a Scala import of a package whose package object has a one-parameter def returning a class with `doThing`, and to an explicit import of that class. The type of `x` is not inferred, so a name another value has links too; that makes the verdict conservative, not less.
- **Jars of dependencies that are not downloaded yet**: when a project has Java, Kotlin or Scala imports, the jar of each Maven or Gradle dependency is taken from the local repository or downloaded once from Maven Central into `~/.kirograph/jars`. A dependency Maven Central has no jar for is not asked again. Set `KIROGRAPH_NO_JAR_FETCH=1` to keep the analysis offline. The first index of a large Java project downloads its jars once.

## [1.6.4] - 2026-11-24: the Kiro agent file follows the enabled features

### Fixed

- **The Kiro agent listed tools the server does not expose**: `.kiro/agents/kirograph.json` allowed every KiroGraph tool, including those of features that are off, and its description did not mention code health or complexity. Its tool list now comes from the same enabled features as the MCP server, and its description names them ([#124](https://github.com/davide-desio-eleva/kirograph/issues/124)).
- **`kirograph caveman` dropped the agent's optional entries**: rewriting the agent without flags removed the architecture, security and patterns entries. It now uses the features of the last install, saved in `.kirograph/install-state.json`.

## [1.6.3] - 2026-11-24: installer modes Default and Light

### Changed

- **The first installer choice is Default**: it enables the Developer profile (code health, navigation, complexity, call-site tracking), so the MCP server exposes the health and complexity tools without choosing a profile.
- **Core is now Light**: "Core only" is renamed Light, and says it enables only the three core tools (search, context, node). The install mode value `core` is now `light`.

## [1.6.2] - 2026-11-24: Kiro starts the MCP server when opened from the Dock or Finder

Kiro started outside a terminal could not connect to KiroGraph: the generated `.kiro/settings/mcp.json` ran `kirograph` by its bare name, which a GUI-launched app finds only on the PATH of a shell profile, and not when the binary lives in a version manager or Homebrew directory.

### Upgrading

- **Run `kirograph init` again** (or `kirograph doctor --fix`) in each project using Kiro: the entry in `.kiro/settings/mcp.json` is rewritten with the absolute Node binary and the absolute KiroGraph entry script. An absolute path goes stale after a Node version switch or a reinstall; `kirograph doctor` reports it.

### Fixed

- **Kiro cannot start the MCP server**: the installer writes the Node binary and the entry script as absolute paths instead of the bare `kirograph` command ([#121](https://github.com/davide-desio-eleva/kirograph/issues/121)). Other installer targets still write the bare command.
- **`kirograph doctor` did not see a bare or stale Kiro MCP launch**: it checks that `kirograph` is on the shell PATH, which says nothing about a Kiro started from the Dock. It now reports a bare command as a warning and a launch path that no longer exists as a failure, and `--fix` rewrites both.

## [1.6.1] - 2026-11-19: calls on receivers whose type the code does not write down, and fixes to 1.6.0

Compared with 1.6.0, in a sample of 50 random call edges checked against the code (django, fastify, nest, commons-lang, OpenZeppelin, 10 each, as for 1.6.0) 50 are right (49 in 1.6.0); so are 50 of 50 drawn from the edges 1.6.1 adds, and 20 of 20 of those typed by a parameter's callers. Call edges, 1.6.0 → 1.6.1: django 180,265 → 183,622, fastify 7,077 → 6,569, nest 23,190 → 23,411, commons-lang 53,033 → 53,425, OpenZeppelin 8,452 → 9,252, Slim 2,822 → 3,010, sinatra 2,138 → 2,214. A removed edge was wrong, or reaches another target now: a class's call reached the first method of the name in its file, not its own override; `done()` reached a `done` variable of another file; `article_set.all()` reached `QuerySet.all`; fastify's `reply.send()` reached a `send` nested in another function. A full index takes about 9% longer (django 28.4 s → 31.0 s).

### Upgrading

- **Index again after upgrading** (`kirograph index --force`): a call is now placed at the name it calls and records the classes it passes, and call edges record what their resolution read; a graph built by 1.6.0 gets them for each file only when that file changes. The database itself needs nothing: 1.6.1 opens a 1.6.0 database as it is.

### Fixed

- **tsconfig `paths` were lost when the file also had a glob**: comments were removed from tsconfig.json by a pattern that also matched inside strings, so a path alias ending in `/*` followed by a glob such as `"**/*.ts"` (the default Next.js and Vite tsconfig) left invalid JSON, and no `@/…` import resolved. Comments are now removed outside strings only.
- **The switch to WAL could happen under an idle KiroGraph 1.5 process**: a 1.5 process keeps its marker in `.kirograph/db-writers/` from open to close, refreshed only while it works, and 1.6 took a marker older than 30 seconds for a process that had gone. Any marker of a live process now stops the switch; `kirograph unlock --force` clears markers whose pid belongs to another program.
- **Writes of two processes**: an explicit transaction began deferred, so in WAL one that read before its first write failed at once when another process committed in between (a resolution batch was then skipped). Transactions now begin `IMMEDIATE`, waiting for the write lock. A `database table is locked` error (a conflict inside one connection, which waiting never ends) is no longer retried in a loop for two minutes.
- **An interrupted migration was never run again**: migrations ran newest first and were skipped by the highest version recorded, so a migration 4 interrupted after 5 was recorded (the removal of duplicate edges) never ran. Each migration not yet recorded now runs, in order.
- **Extraction read nodes of a deleted tree**: the declarations read from a file were kept by its text, so a file parsed again with the same text (a long-running server, two identical files) read nodes of a tree already freed. They are dropped with the tree. The receiver typing of C#, Kotlin, Swift, Go, Rust, Dart, PHP and Ruby reads a scope once per file (it read it again for every call).
- **C variadic macros** (`#define LOG(fmt, ...)`) broke the expansion of token-pasting macros (`...` was read as a pattern); the cache of expanded headers is bounded.
- **A Svelte component without symbols** (markup only) had no node, so imports of it did not resolve; it is a module, as Vue and Astro files are.
- **Python modules of the same name**: `from types import X` resolved to one of the project's `types.py` files by the length of its path, the first found on a tie; it is the one by the importing file (or in the nearest folder above it), else the shortest when only one is that short, else none.
- **Ruby's `empty?` and `save!` are calls of those methods**: a method name ending in `?` or `!` was not read as one, so `x.empty?` was recorded as a call of `x` (sinatra: `token.empty?` reached the method `token`). Elixir's `Foo.bar().baz()` was `bar` twice; it is `bar` and `baz`.
- **The calls of a chain are each an edge**: a call was placed where its expression starts, so the calls of one chain (`new CompareToBuilder().append(a).append(b)`, `reply.code(404).send()`, Kotlin's and Swift's `Foo().save().save()`, PHP's `->save()->save()`, Lua's `obj:a():b()`) shared a place and were one edge; a call is placed at the name it calls, in every language (a chain over several lines: each call on its line). A call of what a call returns (`self.admin_view(view)(request)`) is no call of `admin_view` a second time.
- **A class's calls resolve as its methods' do**: a class node also holds the calls of everything it contains, and these were resolved as if made from outside the class (`self.has_delete_permission()` in `InlineModelAdmin` reached `BaseModelAdmin`'s, the first of the name in the file); a call is now made from the innermost class around it, nested classes included (`stream()` in commons-lang's `Streams.FailableStream` is its own, not the outer `Streams.stream()`), and a call a local variable holds (`can_delete = self.has_delete_permission(…)`) from the class of the function the variable is in.
- **A parameter called is the function passed in**: a bare call of a parameter of an enclosing function (`done()`, `resolve(true)`, `cb(err)`, `next()`) reached a function or a variable of that name elsewhere in the project, such as the arrow `resolve => …` of another `new Promise` (fastify: 440 such edges, nest: hundreds); it stays unresolved.
- **A receiver named for a collection** (`article_set`, `settings_dict`, `user_list`) is no longer an instance of every class that shares its last word (`QuerySet`, `MultiValueDict`): only a class of its whole name (`RecordSet` for `record_set`).
- **A wrapper's call on the object it holds** (`self.orig_loader.load()` inside `load`) no longer reaches the method that makes it.

### Added

Call resolution reads the types the code does not write down ([#116](https://github.com/davide-desio-eleva/kirograph/issues/116)):

- **A receiver's type is inferred when the code does not declare it** ([#116](https://github.com/davide-desio-eleva/kirograph/issues/116)): a Python, JavaScript or TypeScript function without a return type returns the type of what it returns, when every `return` gives the same one (`return Query()`, `return self`, a local made by a constructor), and so does an arrow function's expression body; `make_query().clone().filter()` follows each step. In Python, `cls()`, `self.__class__()` and `type(self)()` are the own class.
- **Ruby receivers are typed**: a local or an instance variable assigned `Foo.new` (`@cache = Cache.new` in any method of the class), `Foo.new.bar`, and a method whose last expression or `return` is a `Foo.new` (`make_ledger.add`, a call without parentheses); `Class.new(Base)` is a `Base`. A `Foo.new` on a module (Sinatra's `Sinatra.new(…)`) is a method of it, so the receiver stays untyped. A type named in another gem of the repository (rack-protection's `Request`, which is Rack's) is not the one meant: without an import to say otherwise, a type is taken from the caller's gem (the path before `lib/`, `test/` or `spec/`).
- **Elements of collections are typed**: a loop variable (`for x in xs`, `for (const x of xs)`, Java's `for (var x : xs)`), a comprehension's (`[x.save() for x in xs]`) and a callback's first parameter (`xs.forEach(x => …)`, `.map`, `.filter`, Java's `xs.forEach(x -> …)`) are an element of `xs`, when `xs` is declared a collection (`list[Foo]`, `List[Foo]`, `Iterable[Foo]`, `Foo[]`, `Array<Foo>`, `List<Foo>`, …). An array of Foo is no longer taken for a Foo (`xs.find()` on a `Foo[]` reached `Foo.find`). In Java, `for (Foo x : xs)` types `x`.
- **Parameters without a type**: a parameter is typed by its default value (`def f(repo=Repo())`, `(repo = new Repo())`), else by what the callers of its function pass, in any file, when every one of them passes the same class (by position or by keyword; a caller that leaves the default does not count, one whose argument is unknown leaves the parameter untyped). A constructor's callers are the calls of its class. On django: `ChangeList(…, model_admin)` types `model_admin` as `ModelAdmin`, `update_join_types(query)` `query` as `Query`.
- **A parameter typed by callers that pass a class of a name two classes have**: the class is the one the callers see (their own, the ones they import; when they see different sets, the class all of them see), not left untyped; callers that pass a library's class (imported from `ws`, `events`) make the parameter that class, whose methods are none of the project's. A class a resolution could not reach from the callee (a test's stub) types nothing.
- **Lists the code does not declare**: a local or a field assigned a list of one class (`[Foo(), Foo()]`), or an empty list filled with one class (`xs.append(Foo())`, `this.items.push(new Foo())`), has elements of that class; a function that returns such a list, or declares `list[Foo]`, `Foo[]`, `List<Foo>`, returns Foo elements, so `for x in get_items()` and `getItems().forEach(x => …)` type `x`, and `get_items().save()` reaches no `Foo`.
- **JavaScript constructor functions are classes**: `Reply.prototype.send = function (…) {…}` is the method `send` of `function Reply`, which is a class; `new Reply()`, `this.code()` in a prototype method and `return this` (chains: `reply.code(404).send()`) reach them. fastify's `reply.send()` reached the `FastifyReply` declaration in `types/reply.d.ts`, or a `send` nested in another function; 1,676 such calls now reach `lib/reply.js`.
- **A sync re-resolves what a change affects elsewhere**: a call edge records the files its resolution read besides the caller's and the target's (the types its method was looked up in, the function whose return type typed its receiver, the callers that typed its parameter), and a sync of one of them resolves it again; so does a sync that adds a caller to a function whose parameter typed a call. A method overridden in a subclass, a return type changed, a new caller passing another class: the graph after a sync is the one a full index gives (a call reached the old method until the next full index).

## [1.6.0] - 2026-11-18: SQLite in WAL mode, every grammar built from a pinned source, 43 languages extracted and their calls resolved to the right function

Compared with 1.5.4 on 32 open-source projects, one per language (django, fastify, nest, commons-lang, okio, gin, ripgrep, fmt, Slim, Alamofire, OpenZeppelin, and others): in a sample of 50 random call edges checked against the code, 26 were right in 1.5.4 and 49 are in 1.6.0; thirteen languages that gave no symbols, or almost none, are extracted (Haskell, Liquid, Perl, PowerShell, R, Julia, Nix, Pascal, Verilog, Astro, Vue, OCaml, C / C++); imports resolve to project files in every language; supertypes are in the graph for every language that has them; and a full index is faster on all 32 projects (django 44.8 s → 33.4 s). Fewer calls resolve where 1.5.4 guessed (django 347,258 → 181,194): those guesses were wrong about half of the time.

### ⚠️ Breaking

- **Node.js 22.16 or later is required** ([#88](https://github.com/davide-desio-eleva/kirograph/issues/88)): the graph database now uses the SQLite built into Node.js (`node:sqlite`), which has full-text search (FTS5) from 22.16. On an older Node.js every command stops at once with a message saying so (`nvm install 22`).
- **The database switches to WAL on first open** ([#88](https://github.com/davide-desio-eleva/kirograph/issues/88)): stop every KiroGraph 1.5 process using the project (the IDE or MCP server that runs it, any running sync) before upgrading. 1.6 refuses to open a database that a live 1.5 process still uses, and says so. A database opened by 1.6 cannot be opened by 1.5 again: to go back, delete `.kirograph/kirograph.db*` and index again.
- **Index again after upgrading** (`kirograph index --force`): the grammars and the resolution of calls changed (see below), and a graph built by 1.5 keeps its old symbols and calls for every file until that file changes.

### Added

- **Haskell and Liquid are parsed**: `.hs` and `.liquid` files were tracked without symbols (no grammar). tree-sitter-haskell 0.23.1 and hankthetank27/tree-sitter-liquid (current) are built from source like the others. Haskell: modules, `data` / `newtype`, `type`, `class`, functions (the equations of one function are one symbol, with the calls of all of them), calls (`f x`, `M.lookup`), imports by module path (`Data.Stack` → `Data/Stack.hs`); hakyll: 1,103 symbols, 1,548 resolved calls, 359 imports. Liquid: a template is a component named after its file, `{% render %}` / `{% include %}` are imports of `snippets/`, `{% section %}` of `sections/`, `assign` / `capture` variables; Shopify's Dawn theme: 637 symbols, all 128 of its renders and sections resolved.
- **Perl, PowerShell, R, Julia, Nix, Pascal, Verilog, SCSS and Astro are extracted**: these grammars were loaded but their names were never read, so their files gave few or no symbols (Perl, PowerShell, Pascal, Verilog and Astro none; R and Nix the wrong names; Julia modules only). `src/extraction/lang-specs.ts` gives each its declarations, calls and imports: R's `f <- function…`, `pkg::f()`, `library(x)`; Perl's `sub`, `package`, `use`, `Pkg->new`, `$o->m()`; PowerShell's functions, classes, methods, commands, `Import-Module`; Julia's `function`, `f(x) = …`, `struct`, `abstract type`, `using` (a signature is not a call); Nix's `let` bindings and functions, `import ./x.nix` (a module's settings are not symbols); Pascal's units, implemented routines, methods, classes, `uses`; Verilog's modules, functions, tasks, and an instance as a use of its module; SCSS's `$variables`, `@use`, and `@include` as a call to the mixin (it was recorded as an import); Astro's frontmatter, read as TypeScript. On mojo (Perl) 1,292 functions and 1,287 resolved calls, on dplyr (R) 952 functions and 3,762 calls, on DataStructures.jl 933 functions and 2,692 calls, on python4delphi (Pascal) 3,542 methods and 4,148 calls, where there were none or a handful.
- **Lua is parsed**: its grammar (Azganoth's, unchanged since 2022) failed on most current Lua — 52 of 77 files of telescope.nvim and 54 of 65 of lazy.nvim. It is now `@tree-sitter-grammars/tree-sitter-lua` 0.4.1, with no file failing, and the extraction follows its nodes: `function M.greet()` and `function M:method()` are functions named greet and method, `local f = function…` and `M.f = function…` functions, `local x = …` and `x = …` variables, calls with their receiver (`M.greet`, `obj:call`). telescope.nvim: 695 functions and 1,739 resolved calls (290 and 370 before).
- **OCaml is extracted**: no OCaml name was ever read (`value_name`, `type_constructor`, `module_name`), so `.ml` files gave no symbol. `let` bindings (functions when they take parameters or are a `fun`), types, modules, `open` and calls through modules (`Cohttp.Header.iter`) are extracted: on ocaml-cohttp 3,672 symbols and 2,841 resolved calls, where there were none.
- **C and C++ symbols are extracted**: a C or C++ function's name is in its declarator (`int *name(…)`, `Class::name`), and the extractor took the first type name of the declaration instead, so a C function was named after its return type (on jq, 205 functions named `jv`), and classes, structs, namespaces and typedefs were not extracted at all. Now functions and methods (in the class, `Class::name`, constructors, destructors, operators), classes, structs, unions and enums with a body, namespaces and typedefs are; prototypes are not, so a call has the definition as its one candidate. On jq, 1,098 symbols and 5,820 resolved calls (76 in 1.5.4); on fmt, 6,298 symbols and 15,537 calls (68). Calls through a C++ scope or with template arguments (`detail::helper<int>()`) and Rust's turbofish (`parse::<u8>()`) are recorded by the function's name.
- **Vue and Svelte scripts are extracted**: a component's `<script>` was not read, so `.vue` and `.svelte` files gave no symbol (Svelte has no grammar for its markup). The script blocks are parsed in their `lang` (TypeScript or JavaScript), as Astro's frontmatter is, with the file's lines: on vitepress 288 symbols from 76 Vue files (none before).
- **Elm is indexed** ([#91](https://github.com/davide-desio-eleva/kirograph/issues/91)): the Elm grammar was ABI 12, which the tree-sitter runtime refuses, so `.elm` files gave no symbols at all. With tree-sitter-elm 5.9.4 and Elm's identifiers recognised, functions and type aliases are indexed (on elm/core: 399 functions and 26 type aliases, where there were none). A test now fails if any grammar has an ABI the runtime does not load.
- **Elm calls and imports**: a function's body is a sibling of its left side (name and parameters), so its calls belonged to no symbol; the value declaration is the function now, its calls (`helper 1`, `String.fromInt n`) and `import`s (by module path) are extracted. elm/core: 1,395 resolved calls, 101 imports (none).
- **`.mts`, `.cts` and `.mm` files are indexed**, as TypeScript and Objective-C(++).
- **ReScript is indexed** ([#91](https://github.com/davide-desio-eleva/kirograph/issues/91)): the extractor looked for node types the ReScript grammar does not have, and did not read its identifiers, so `.res` and `.resi` files gave no symbols. Functions (`let f = (…) => …`), other `let` bindings (variables), types and modules are indexed now: on rescript-lang.org, 834 functions, 2,349 variables, 448 types and 290 modules, where there were none.
- **Imports resolve in every language**: only relative JavaScript / TypeScript imports, Python's and C's includes reached a project file; Java, C#, Go, Rust, Swift, PHP, Perl, Pascal and Julia imports never did, Kotlin and Scala almost never, and TypeScript ones through a workspace package or tsconfig `paths` neither. `src/resolution/import-resolver.ts` resolves them language by language: Java / Kotlin / Scala by the file's `package` and its declarations (`.*` / `._` for the package), C# by namespace, Go by the module path in `go.mod`, Rust by `crate::` / `self::` / `super::`, workspace crates and the module tree (`[lib]` / `[[bin]]` paths of Cargo.toml included), PHP by PSR-4 from composer.json, Ruby's `require` / `require_relative`, Dart's `package:` from pubspec.yaml, Swift's targets from Package.swift, Perl's `Foo::Bar`, Pascal's units, Elixir's modules, Lua's `require("a.b")`, OCaml's modules, and JavaScript / TypeScript through tsconfig `paths`, workspace packages (package.json names) and `./x.js` for `x.ts`. Imports of a library resolve to nothing. Imports resolved, before → after: commons-lang (Java) 0 → 835, okio (Kotlin) 0 → 2,917 (69%), MediatR (C#) 0 → 597 (53%), Alamofire (Swift) 0 → 1,980 (93%), nest (TypeScript) 51 → 5,280 (67%), telescope.nvim (Lua) none → 83%, mojo (Perl) 0 → 75%. Import extraction too: every import of a Go `import ( … )` block (the first only before), Ruby's `require`, Dart's `import` / `export`, Lua's `require`, Julia's `include`, CommonJS `require()` and dynamic `import()` (fastify: 1,014 imports, 8 before). Ruby `module` declarations are extracted (they were walked through, as Python's root `module` node is): Sinatra 138 modules, 2,162 resolved calls (1,336). A `.h` written in Objective-C is parsed as Objective-C, and the methods an `@interface` declares are not nodes (the `@implementation`'s are), as C prototypes are not.
- **Python imports are resolved to the project's modules**: `from .base import x`, `import django.db` and `from django.db import models` (a submodule) reach their files, `__init__.py` included; a module path starts at a package root, so `import copy` is no longer `django/utils/copy.py`. Calls follow what a package's `__init__.py` (or a JS `index` file) re-exports: `Template()` after `from django.template import Template` reaches `django/template/base.py`. On django, 2,382 import edges became 10,052.
- **C and C++ calls follow the includes**: `#include "jv.h"` resolves to the project's header, next to the including file or by its path (`fmt/format.h` → `include/fmt/format.h`), headers without symbols of their own included; a system header (`<string.h>`) is not a project file. A bare call reaches a function of another file only when the file can see it: in a header it includes, directly or not, declared by one (`jv.h` declares what `jv_print.c` defines), or by a prototype of its own (`extern jv _jq_path_append(…);`); a declaration a token-pasting macro writes counts (`#define BINOP(name) jv binop_##name(jv, jv);` applied to a list), and a source compiled inside another (decNumber's `decBasic.c`) sees what its includer sees. gtest's `printf`, `memcpy` and `getpagesize` are the C library's, no longer fmt's functions of those names; jq's calls to `fread` and `ferror` are no longer its error-injection wrappers. On jq 130 include edges (none before), on fmt 170 (7).
- **Solidity and SCSS imports resolve**: `import "./IERC20.sol"` and remappings (`@openzeppelin/contracts/=contracts/`) were not even extracted; SCSS's `@use` / `@import` resolve to `name.scss`, the partial `_name.scss` or `name/_index.scss`. OpenZeppelin 981 import edges (none), bootstrap 90 (none).
- **Inheritance of TypeScript, JavaScript and Python classes is in the graph**: `extends` / `implements` edges were extracted for Java and C# only, so `kirograph_type_hierarchy` found nothing for these languages (django: 9,430 edges, nest: 630). A supertype resolves in the class's language, its file, the files it imports, or as the one type of the name; with several left, none.
- **Supertypes of C++, Swift, Rust, Go, Scala, PHP, Ruby, Dart, Objective-C, Solidity and Pascal**: `extends` / `implements` edges were extracted for Java, C#, TypeScript, JavaScript, Python and Kotlin only, so `kirograph_type_hierarchy` showed nothing for these languages and a method a type inherits was out of reach. Now: C++ base classes, Swift's inheritance clause, Rust's `impl Trait for Type` and trait bounds, Go's embedded fields and interfaces, Scala's `extends … with`, PHP's `extends` / `implements`, Ruby's `< Base` and included modules, Dart's `extends` / `with` / `implements`, Objective-C's superclass and protocols, Solidity's `is`, Pascal's `class(TBase, IIntf)`. A Rust `impl Display for Point` is Point's (it was named after the trait): on ripgrep 5,294 resolved calls (3,176).
- **The type of a receiver is read where the code declares it** (TypeScript, JavaScript, Python, Java): a parameter with a type, a local with a type or made by a constructor (`const repo = new Repo()`, `repo = Repo()`), a field of the class (typed, a TypeScript constructor parameter property, `this.x = …` / `self.x = …` given a typed parameter or a constructor call). `this.userService.find()` with `constructor(private userService: UserService)` reaches `UserService.find`, or the `find` it inherits. On nest 3,898 calls and on django 14,086 are resolved through the receiver's type.
- **Receivers with a declared type in C#, Kotlin, Swift, Go, Rust, Dart and PHP**: as for TypeScript, JavaScript, Python and Java, a call on a receiver whose type the code declares reaches the method of that type or its supertypes: typed parameters, locals with a type or made by a constructor (`new X()`, `X()`, `X::new()`, `&X{}`, `NewX()`), fields (typed, promoted constructor parameters, `self.x = param`), a field named without `this` (C#, Kotlin, Swift, Dart), and in Go and Rust `s.field` / `self.field` through the method's receiver and the struct declared in the file. A Go method is owned by its receiver's type (`func (c *Context) String()` is Context's). Resolved calls: gin (Go) 1,841 → 2,693, Alamofire (Swift) 5,530 → 6,622, ripgrep (Rust) 5,375 → 6,209, okio (Kotlin) 6,011 → 6,788, Slim (PHP) 2,676 → 2,819.
- **A receiver that a call returns is typed by the function's declared return type**: `makeRepo().save()`, `const store = await loadStore(); store.find()`, `this.repo().find()`, Java builder chains (`TypeUtils.wildcardType().withLowerBounds()`). The return type a function or method declares (`(): Repo`, `(): Promise<Repo>` taken as the awaited value, Python `-> Repo`, Java's) is stored on its node (`return_type`, schema version 5).
- **The methods a TypeScript interface or abstract class declares are nodes**, so a call through a receiver typed by an interface (`consumer.apply()` with `consumer: MiddlewareConsumer`) reaches the contract's method, and `callers` of it answer who uses the contract (nest: 687 methods).
- **Method calls of PHP, Objective-C and Dart are extracted**: PHP gave its function calls only (not `$this->run()`, `$o->m()`, `Foo::bar()`, `new X()`), Objective-C its C function calls only (not `[obj run:1]`), Dart none (its grammar has no call node: a call is a selector with arguments). On Slim (PHP) 2,822 resolved calls (4 in 1.5.4), on AFNetworking (Objective-C) 1,285 (none), on dart-lang/http 5,440 with the method bodies below (none).
- **A file with no symbol of its own can be imported**: an import edge points at a node of the file, so a file of code with none (`module.exports = {}`, a header of prototypes, a Liquid snippet of markup) could not be reached and its imports stayed references. It gets a `module` node named after it (its folder's name for `__init__.py`, `index.*`): jq 167 resolved includes (126), AFNetworking 130 (86).
- **Grammars built from pinned sources** ([#91](https://github.com/davide-desio-eleva/kirograph/issues/91)): the WASM grammars no longer come from the `tree-sitter-wasms` package. `grammars/grammars.json` pins the source of each language (npm version or git commit) and records the fingerprint of the built grammar (ABI, node kinds, fields, parse states); `scripts/grammars.mjs build` compiles them with `tree-sitter-cli`, and a test fails when a WASM file differs from its fingerprint. The native engine will compile the same sources, so both engines parse every file into the same tree. This release rebuilds the grammars at the versions used until now, except YAML, Elm and ReScript: the graph is identical on fastify and django, and the Swift graph on Alamofire. One dependency less (`tree-sitter-wasms`).
- **Every grammar is built from a pinned source**: the 12 grammars committed by hand before (Astro, GDScript, HCL, Julia, Nix, Pascal, Perl, PowerShell, R, SCSS, SQL, Verilog) have their sources in the manifest now. Seven are the same grammar, to the byte of their fingerprint (Astro, GDScript, HCL, Julia, Pascal, SCSS, Verilog); Nix, Perl, PowerShell, R and SQL move to their current releases, with the same graph on home-manager, mojo, posh-git and dplyr (SQL files are read from their text, not with the grammar). Perl's scanner uses `strchr`, which the WASM runtime lacks: the build gives it one.
- **A grammar can be pinned between releases**: `"generate": true` in `grammars/grammars.json` generates the parser from the pinned commit's `grammar.js` with the pinned tree-sitter-cli, for a repository that publishes generated parsers only at releases. Swift uses it: its fixes after 0.7.4 (the empty tuple `()` as an expression, among others) are not released yet.

### Changed

- **Real SQLite locking instead of the WASM driver** ([#88](https://github.com/davide-desio-eleva/kirograph/issues/88)): node-sqlite3-wasm locked the database by creating a directory, for reads too, so a running sync blocked every MCP query, and a process killed mid-write left a lock and a journal behind. With `node:sqlite` in WAL mode readers never wait for the writer, a second writer waits for the first, and a killed process leaves nothing to clean: the next open replays the WAL. The `kirograph.db.lock` directory, the `db-writers/` markers and the journal replay are gone; `kirograph unlock` still removes those left by 1.5. One dependency less (`node-sqlite3-wasm`). Writes and reads are faster too: on django (Node 22.16), a full index went from 19.8 s to 14.2 s, a sync of 20 changed files from 8.7 s to 5.6 s, and 200 searches from 5.0 s to 3.0 s; the graph is identical (same nodes, edges and references on django and fastify).
- **A call is resolved to the function it calls, or to nothing**: resolution by name took the first node of the project with the name, whatever its language, kind or place, so `pattern.test(s)` became a call to the `test` job of a GitHub workflow, `json.dumps()` in Python a call into `biome.json`, `t.assert.ok()` a call to a test of another file, and calls went to type aliases and imports. Calls now record what they are made on (`pattern`, `this.userService`) and, where the code declares it, its type, and resolution follows CodeGraph's rules: a call on a receiver of a declared type reaches the method of that type or of its supertypes, nothing when the type is a library's; a candidate is in the caller's language family and is something a call runs; a bare call reaches a function of its own file, else the one of the name in a file it imports, else the one of the name in the project; a call on `this` / `self` a member of its own class; a call on another receiver a member of a type, or a function or class of a module the file imports, that the receiver names (`this.userService.find()` → `UserService.find`, `models.CharField()` → `django/db/models/fields`); code that is not a test never reaches a test file; with several candidates left, the call stays unresolved. Fewer edges, and right ones: compared with 1.5.4, django's resolved calls went from 347,258 to 181,194, fastify's from 14,880 to 7,099, nest's from 41,849 to 23,238, and in a sample of 50 random call edges over five projects 49 are right (26 in 1.5.4); in samples of the calls dropped almost all were wrong (`self.page.locator()` → a docs extension, `Array.isArray()` → a pipe, `os.makedirs()` → `django/utils/_os.py`), and many calls now reach the right function where they reached a wrong one (`reverse()` → `django/urls/base.py`, `Test.createTestingModule()` → `packages/testing/test.ts`). `callers`, `callees`, `impact` and `path` answer with fewer false positives.
- **TypeScript, TSX and JavaScript grammars upgraded** to tree-sitter-typescript 0.23.2 and tree-sitter-javascript 0.25.0 (from 0.20.5 and 0.20.4). Files the old grammars could not parse now give their symbols (on excalidraw, 3 of 372 TypeScript files, among them an `export const version` and the functions around it); the Glimmer template nodes are gone, which nothing read. On django the graph is unchanged; on fastify, nest and excalidraw 1 to 10 symbols are added, in files that still have a syntax error and that the new grammar recovers further. `export type * from` (TypeScript 5.0) is still a syntax error: no tree-sitter-typescript release parses it yet.
- **Python, Go, Rust, Java, C and C++ grammars upgraded**: tree-sitter-python 0.21.0 → 0.25.0, tree-sitter-go 0.20.0 → 0.25.0, tree-sitter-rust 0.20.4 → 0.24.0, tree-sitter-java 0.20.2 → 0.23.5, tree-sitter-c 0.20.8 → 0.24.1, tree-sitter-cpp 0.20.5 → 0.23.4. The graph is the same on django, apache/commons-lang, ripgrep and jq; Go's grouped `var ( … )` (now in a `var_spec_list`) and its generic calls (`getTyped[bool](c)`, now an index expression) are read as before.
- **C#, Swift, Scala, PHP, Ruby and Dart grammars upgraded**: tree-sitter-c-sharp 0.20.0 → 0.23.5, tree-sitter-swift 0.4.3 → its current commit (generated from its grammar, see below), tree-sitter-scala 0.19.0 → 0.24.0, tree-sitter-php 0.22.8 → 0.24.2, tree-sitter-ruby 0.20.1 → 0.23.1, tree-sitter-dart to the current commit. Files the old grammars could not parse now give their symbols: on MediatR 14 C# files had syntax errors (primary constructors, newer syntax), none now; on os-lib 47 of 61 Scala files (Scala 3 syntax), none now; on Alamofire 10 of 101 Swift files, 1 (`#error` inside a type's `#if`, not supported by the grammar yet). On Slim (PHP), Sinatra (Ruby) and dart-lang/http the graph is the same. A C# `using Alias = Foo.Bar;` imports `Foo.Bar`, not the alias.
- **Kotlin grammar upgraded** from tree-sitter-kotlin 0.3.8 (npm, 2024) to the current fwcd/tree-sitter-kotlin (pinned commit): on square/moshi 11 of 86 Kotlin files had syntax errors and on square/okio 24 of 313, none now. The node types are a superset of 0.3.8's. With it, Kotlin `object` declarations are classes, constructor parameters with `val` / `var` are properties, `: Base(), Api` gives `extends` / `implements` edges, and `import a.b.C as D` imports `a.b.C`; moshi has 2,167 resolved calls (1,983 before), okio 6,347 (5,840).
- **Bash, Lua, Elixir, OCaml, Objective-C, Solidity, Vue, CSS and HTML grammars upgraded**: tree-sitter-bash 0.20.5 → 0.25.1, tree-sitter-elixir 0.1.1 → 0.3.5, tree-sitter-ocaml 0.20.4 → 0.24.2, tree-sitter-objc 2.1.0 → 3.0.2, tree-sitter-css 0.20.0 → 0.25.0, tree-sitter-html 0.20.4 → 0.23.2, Solidity and Vue to their current commits. The graph is the same on nvm (Bash), plug (Elixir), AFNetworking (Objective-C), vitepress (Vue, CSS, HTML) and OpenZeppelin (Solidity: 58 of 451 files had syntax errors, none now). Solidity's grammar reads `a || super.f()` as `(a || super).f()` since 1.2.6: the receiver of such a call is taken as written (`super`).
- **YAML grammar upgraded** to `@tree-sitter-grammars/tree-sitter-yaml` 0.7.1 (from tree-sitter-yaml 0.5.0, whose C++ scanner no longer builds). The extracted graph of YAML files is unchanged on fastify and django.
- **ReScript grammar upgraded** to tree-sitter-rescript 6.0.0 (from a 2023 commit whose generated parser was never published, and whose grammar the current CLI rejects). The old grammar could not parse recent syntax: on rescript-lang.org, 45 of 345 files had syntax errors, none now; on rescript-core the graph is the same with both grammars.

### Fixed

- **Java methods are named by their name, not by their return type**: a method returning a class (`Journal journal()`, `String repeat(…)`) was recorded with the class's name, so `kirograph_search` and every tool that looks a method up by name could not find it, and calls to it never resolved. On apache/commons-lang 2,189 of its methods had the wrong name; with the fix, its resolved calls went from 10,071 to 17,741. Declarations now take their name from the grammar's `name` field when there is one.
- **Chained calls are no longer lost**: in `makeRepo().save()` the call to `save` was recorded as a second call to `makeRepo`, in every language whose calls take a member expression (JavaScript, TypeScript, Python, Rust, C, Go).
- **Chained calls in Kotlin and Swift**: in `repo.load(id).also { … }` the call to `also` was recorded as a call to `load`; the member's name is now read from the navigation expression.
- **A call on `super` reaches the parent's method**: `super.save()` inside an override of `save` was resolved to the override itself (the caller's own class was searched first, as for `this`); it now reaches the method of the supertypes, and nothing when the parent is a library's. On OpenZeppelin all 230 `super` calls reach the parent contract (they reached the calling function).
- **A bare call inside a class reaches an inherited method**: in the languages where a bare name can be `this`'s (Java, C#, Kotlin, Swift, Scala, Dart, C++, Objective-C, Ruby, Solidity), `_mint()` in a contract that extends ERC20 reaches ERC20's. Solidity was not among those languages, so a contract's calls to its own functions were unresolved: OpenZeppelin 7,184 resolved calls (3,150). Solidity `library` declarations are nodes (their functions had no owner).
- **Supertypes between same-named candidates**: several types of the name made a supertype unresolved; now the ones of a single file are one (C#'s `IRequestHandler<T>` and `IRequestHandler<T, R>`), else the single nearest one by folder (a sample project's own `Ping`). The supertypes a library declares (`Exception`, `Serializable`, `RuntimeException`) are no longer taken for project nodes of the name, which 1.5 did.
- **Dart method bodies are their methods'**: a Dart method's body follows its signature as a sibling, so its calls were the class's and every method had no callee. They are the method's now, and it ends where its body does: dart-lang/http 5,440 resolved calls (1,093).
- **A C++ header is parsed as C++**: a `.h` file was always C, so the headers of a C++ library (fmt, gtest) were parsed with the C grammar. A `.h` with a namespace, a template, a class body or an access specifier is now C++; a C header with an `extern "C"` guard stays C.
- **An SCSS `@include` inside a rule is recorded**: calls need a symbol they are made from, and a rule (`.card { @include rounded(4px); }`) was none. Top-level rules are nodes now, as CSS's are; nested rules are theirs.
- **A binary file with a source extension is not parsed**: Delphi's `.res` resources were read as ReScript. A file with a NUL byte in its first 8 KB is tracked without symbols.

### Known limits

- **Receivers whose type the code does not declare** are resolved by their name, or stay unresolved: a value returned by a function with no return type, Django's `Model.objects`, the element of a collection. 1.5.4 guessed them, wrongly about half of the time; 1.6.1 will infer them where the code determines the type ([#116](https://github.com/davide-desio-eleva/kirograph/issues/116)).
- **Calls into libraries** stay unresolved: their code is not in the index.
- **C macros** other than token pasting (`##`) are not expanded: a function a macro names otherwise is not reached.
- **Swift**: `#error` inside a type's `#if` and `for try await x in try …` are not parsed yet by the grammar.

## [1.5.4] - 2026-11-17: a sync keeps the graph a full index gives, faster syncs and indexes, and a notice when a file changed after the last sync

### Fixed

- **A sync no longer loses the edges coming into a file it rewrites** ([#101](https://github.com/davide-desio-eleva/kirograph/issues/101)): resolution removes a reference once it becomes an edge, so when a sync rewrote a file, the edges into its symbols from other files (callers, imports, subclasses) were deleted and never made again until the next full index. `callers`, `impact`, `path` and the dependency tools were wrong after each edit. Those edges now go back to the unresolved references of the files they come from, and resolution links them again, or leaves them unresolved when the symbol is gone. After any sync the graph is the one a full index of the same files gives: on fastify, after 15 edits and 3 removals, 19,135 edges and 13,148 references identical.
- **Writing a large project is no longer quadratic** ([#93](https://github.com/davide-desio-eleva/kirograph/issues/93)): every file written deletes its references by path first, and `unresolved_refs` had no index on the path, so each delete read the whole table. On django (3,500 files) the parse-and-write phase of a first index went from 53 s to 22 s. The index is created on the next open.
- **A full index no longer parses files without symbols twice** ([#97](https://github.com/davide-desio-eleva/kirograph/issues/97)): the pass that recovers files the WASM parser crashed on re-parsed every file recorded without symbols (SQL migrations, data YAML, some configuration). Only the files whose parse crashed are retried now. On a folder of 8 repositories (10,781 files) that pass went from 48–51 s to 20 ms.
- **`kirograph install` can change the configuration of a project already set up** ([#99](https://github.com/davide-desio-eleva/kirograph/issues/99)): it asked nothing and kept `config.json`, so running it again could not turn a feature on or off. It now asks whether to keep the configuration or answer the questions again (`--yes` keeps it). On Windows, the Rust toolchain folder is added to `PATH` with the right separator when a native addon is built.

### Changed

- **Faster syncs** ([#89](https://github.com/davide-desio-eleva/kirograph/issues/89)): resolution reads only the fields of each node it uses, and the bridge resolvers load whole nodes only when they apply to the project. Each indexed file records its size, mtime and ctime (`stat_key`), as git does. A sync takes a file whose key is unchanged as unchanged without reading it, and reads the index of files once. On django, a sync where git shows no change (every file compared) went from 4.5 s to 1.4 s, and a one-file sync from 2.3 s to 2.0 s. Keys are recorded from the next index or sync on.

### Added

- **Notice on stale files** ([#90](https://github.com/davide-desio-eleva/kirograph/issues/90)): a tool response that names a file changed or deleted after the graph last read it starts with a `⚠️` notice naming the file and asking the agent to read it directly. When the MCP server opens a project that changed while no server was running, it syncs first; the first tool call waits for it for up to 5 seconds.
- **Watch** ([#90](https://github.com/davide-desio-eleva/kirograph/issues/90)): with `"watch": true` (or `KIROGRAPH_WATCH=1`), the MCP server watches the project and syncs the changed files 2 seconds after the last change (`KIROGRAPH_WATCH_DEBOUNCE_MS`). Off by default: it is meant for integrations without hooks; with Kiro the hooks already sync. On Linux it needs Node 20 or later.
- **`kirograph index --timings`** ([#95](https://github.com/davide-desio-eleva/kirograph/issues/95)) prints the time spent in each phase of a full index, like `sync --timings`.

## [1.5.3] - 2026-11-17: SQL tables, views and functions get their real names, and SQL dumps index in a fraction of a second

### Fixed

- **SQL symbols are read from the text of each `CREATE` statement** ([#84](https://github.com/davide-desio-eleva/kirograph/issues/84)): the bundled SQL grammar read the `IF` of `CREATE TABLE IF NOT EXISTS` as the table's name, so on projects whose migrations use that form most tables were called `IF`, and it gave no symbol at all for views, `OR REPLACE`, `TEMPORARY` tables, procedures, or quoted, backticked and bracketed names. `CREATE TABLE | VIEW | MATERIALIZED VIEW | FUNCTION | PROCEDURE` statements are now read directly, in any dialect, with schema-qualified and quoted names. Tables are classes; views, functions and procedures are functions, as before. On 2,544 SQL files from sqlc, laravel, kong, django and a Prisma project, no symbol was lost, 276 were found that were missing, and the end lines and signatures are no longer cut where the grammar gave up.
- **SQL dumps no longer take tens of seconds to index**: the grammar took 48 s on a 540 KB `pg_dump`; extraction of those 2,544 files went from 54 s to 0.2 s.

## [1.5.2] - 2026-11-17: `install` writes the hooks again after `.kiro/` is deleted

### Fixed

- **`kirograph install` wrote no hooks after `.kiro/` was deleted** ([#85](https://github.com/davide-desio-eleva/kirograph/issues/85)), a regression of 1.5.1: the installer took every hook it had recorded in `.kirograph/install-state.json` and could not find as deleted by you, so after a reset of `.kiro/` it wrote none, the sync hook included. When none of the recorded hooks is there, the install is now a new one and writes them all; a hook you delete while keeping the others stays deleted.

## [1.5.1] - 2026-11-17: status reports only files out of date, excluded files stay out of a sync, and `install` keeps your changes

### Upgrade notes

- **The first `kirograph install` after upgrading** has no record yet of what the previous install wrote. It takes a KiroGraph tool missing from an existing `autoApprove` or `allowedTools` as removed by you, and does not add back the compression hint to an install that is there without it. Every later install knows exactly what you changed. `kirograph compression <level>` writes the hint again if you want it.

### Fixed

- **`status` no longer reports files pending that `sync` has nothing to do for** ([#80](https://github.com/davide-desio-eleva/kirograph/issues/80)): it counted every file `git status` lists, so a file with uncommitted edits stayed "pending" until committed, while `sync` read it, found the same content and said "Nothing to sync". It now counts only files missing from the index, removed, or with other content, and answers at once when nothing changed since the last sync. The "N files found" line of a sync is unchanged: those are the files git reports, read to find out whether their content changed.
- **Excluded files are no longer indexed by a sync** ([#80](https://github.com/davide-desio-eleva/kirograph/issues/80)): the list of changed files taken from git ignored `include` and `exclude`, so a new or edited file under an excluded folder (`dist/`, `build/`, `.terraform/`...) was indexed by a sync and removed again by the next full one. It now follows the same rules as a full scan.
- **`kirograph install` run again keeps your changes** ([#82](https://github.com/davide-desio-eleva/kirograph/issues/82)): it replaced the `kirograph` entry of `.kiro/settings/mcp.json` and rewrote `.kiro/agents/kirograph.json` from scratch, so tools removed from `autoApprove` came back and custom resources, MCP servers and hooks of the CLI agent were lost; and it wrote back hooks you had deleted, such as the compression hint. Both files are now merged: KiroGraph's settings are updated, everything you added is kept. What the installer wrote is recorded in `.kirograph/install-state.json`, so a tool or hook you removed stays removed, while one new in a version, or of a feature you turn on, is added.
- **`kirograph compression <level>` no longer removes other hooks**: it rewrote the hooks knowing only the compression setting, so the memory, watchmen and wiki hooks were removed even with those features on, and a legacy (`.kiro.hook`) install was switched to the new format. It now writes every hook from the configuration, in the format already installed.

## [1.5.0] - 2026-11-13: fast syncs on large workspaces, a killed process no longer breaks the database, symbols for Terraform, Helm, shell and JSON

### Upgrade notes

- **Stop every KiroGraph process of 1.4.6 or older before upgrading** (MCP servers in the IDE and CLI, running syncs). They do not write the writer markers this version relies on, and it cannot tell their database lock from a dead process's.
- **Run `kirograph install` again** to update hooks already installed: the new ones use `--background`, so a hook's time limit can no longer kill a sync halfway.
- **The first open of an existing database runs two migrations**: it rebuilds the symbol full-text index, and removes duplicate edges, then gives the space back when that frees a quarter of the file or more. On a large database this can take a while once. Memory is not touched.
- **What is indexed changes slightly**: JSON configuration files and Helm `_helpers.tpl` are now indexed, and files git ignores are no longer indexed as documentation or data.
- Optional packages (semantic engines, data parsers, pattern matching) now install to `~/.kirograph/engines`. Packages an older installer put in the project are still found, and can be removed from it.

### Fixed

- **A killed process no longer leaves the database locked for good** ([#70](https://github.com/davide-desio-eleva/kirograph/issues/70)): the SQLite WASM driver takes its file lock by creating the directory `kirograph.db.lock`, and a process killed while holding it never removes it. Every later open then failed with `Database is locked` until someone ran `kirograph unlock`. A process using the database now leaves a marker in `.kirograph/db-writers/` while it writes. A lock directory older than 5 seconds with no live marker is removed automatically, with a warning. A live holder is waited for by the database busy timeout (120 seconds), so a long sync is not cut short.
- **A second `sync` waits for a running one instead of failing at once** ([#70](https://github.com/davide-desio-eleva/kirograph/issues/70)): a sync that started while another index or sync held the process lock failed immediately with `KiroGraph is locked by PID`. It now waits up to 120 seconds, the same as a read waits on the database lock.

- **A process killed in the middle of a write no longer leaves the database unusable** ([#70](https://github.com/davide-desio-eleva/kirograph/issues/70)): the killed process leaves a rollback journal (`kirograph.db-journal`) that SQLite must replay before the next use. The WASM driver cannot: it answers "is a lock held?" by checking that its lock directory exists, SQLite asks after taking its own lock, hears yes from itself, and waits for a writer that does not exist. The next open spun at 100% CPU for the busy timeout (120 s) and failed with "Database is locked", for good, until someone rolled the database back by hand with the `sqlite3` tool. The journal is now replayed before the database is opened (a copy of the database and the journal is kept in `.kirograph/recovery/`, the last three). Checked on a real `kill -9`: the result is identical to what the `sqlite3` tool produces. If the journal cannot be replayed, nothing is changed and the error says how to recover by hand.
- **`unlock` no longer takes the lock from a running process**: it looked only at the process lock, so it could remove the database lock under an MCP server that had the database open. It now leaves the locks in place while another process has a live writer marker; `--force` overrides.
- **The SQLite driver is pinned** (`node-sqlite3-wasm` 0.8.55, the version KiroGraph is tested with). It was `^0.8.30`, so a new install got whatever 0.8 was latest, and the lock code depends on the driver's internals.
- **Edges are unique**: the `edges` table had no unique key, so `INSERT OR IGNORE` ignored nothing and each security pass added the same `declared_in`, `depends_on` and `has_vulnerability` edges again. A real project had 218,849 rows for 654 distinct edges, and the table and its indexes were 70% of a 98 MB file. Edges are now unique on (source, target, kind, line, column). Opening an older database removes the copies (the first of each stays), and gives back the space when it is a quarter of the file or more. Nothing else is touched, memory included.
- **A lock found while a process is running is cleared too** ([#70](https://github.com/davide-desio-eleva/kirograph/issues/70)): only the open looked for a lock left by a dead process, so an MCP server that met one later waited the full two minutes and failed. SQLite now waits 5 seconds at a time and, between waits, a lock that is at least a minute old and has no live writer behind it is cleared. The age is long on purpose: a writer from KiroGraph 1.4.6 or older leaves no marker, and its lock must not be taken. If the dead process left a journal, the error asks for a restart, which replays it. **Stop every older KiroGraph process before upgrading**: they do not write markers, and this version cannot tell their lock from a dead one's.
- **The Stop hook no longer has to finish before the tool's time limit**: Kiro stops a shell hook after 60 seconds, and a sync that takes longer was killed halfway every turn, which is how the database ended up with a hot journal. `sync --background` and `sync-if-dirty --background` return at once, and start the sync as a separate process when there is something to sync (and none is running); the hooks the installer writes use them. Re-run `kirograph install` to update hooks already installed. `sync-if-dirty` now leaves a workspace that cannot be fingerprinted to the dirty marker alone.
- **A sync that has files failing to parse no longer defeats the fast path**: the fingerprint was recorded only after a sync with no errors at all, so a project with files that always fail (223 in the report) never got it. Only an error that may pass on its own (a busy database, I/O) keeps it from being recorded. `kirograph sync --errors` lists the files that failed in the last sync or index, and the sync prints how to get the list.
- **A sync no longer misses the commits of a pull when the tree has local edits**: when `git status` reported any change, the sync looked only at those files, so whatever a `git pull`, a branch switch or a rebase had changed was left out until a sync ran on a clean tree. The HEAD of each repository is now recorded at every sync (`.kirograph/git-heads.json`), and the next one adds the files of `git diff <recorded>..<current>`. Without a recorded HEAD, or when git cannot diff it (the old commit was garbage collected), the sync looks at every file by hash.
- **A workspace that is a folder inside a repository syncs its edited files**: `git status` reports paths from the top of the repository, and they were read as relative to the folder, so an uncommitted edit pointed at a file that does not exist and was never indexed until the tree was clean.
- **Documentation files are no longer re-indexed on every sync**: the file hash that should have skipped an unchanged document was stored as a JSON string inside the tags array and read as a property of the array, so it never matched. Every document was parsed, rewritten and linked to code again on every sync.
- **Documentation and data files are found the way source files are**: their walk pruned only the folders their own patterns named at the top (`node_modules/**`, `.git/**`), so in a workspace that holds several repositories every sync walked the `.git` folder of each one and any nested `node_modules` or `.terraform`, and indexed the READMEs found there. Documentation, data and manifest files now come from the list git keeps of each repository (tracked files, and untracked ones that are not ignored), less the folders the main `exclude` patterns name, plus the files outside the repositories. A file git ignores is no longer indexed as documentation or data.
- **Removing a documentation file removes its search entries**: the sections were deleted first, and the full-text entries and code links were then looked up through them, so they were left behind.
- **The installer no longer installs packages into your project**: the embedding engines, data parsers and pattern matching were added with `npm install` in the folder the installer ran from, which created a `package.json`, a lock file and a `node_modules` of hundreds of megabytes in the workspace, and made the packages show up as dependencies of the project. They go to `~/.kirograph/engines` now and are loaded from there; a package an older installer put in the project is still found.
- **The git tools work in a folder that holds several repositories** (`diff_context`, `commit_context`, `pr_context`, `changelog`): they ran git in the workspace root and failed with "Not a git repository". Each repository is looked at, and paths are relative to the workspace. `changelog` was also broken everywhere (the log format contains `|`, which the shell read as a pipe), and refs given to these tools were put into a shell command; git is now run with an argument list.
- **`kirograph_mem_lint` no longer closes sessions unless asked**: it closed every "stale" session each time it ran, and judged them by when they started, so a session still in use after two hours was ended. It counts them, closes them with `fix`, and a session is stale when nothing has been recorded in it for the timeout.
- **Memory search no longer fails on punctuation**: `#`, `<`, `|`, `;` or `=` in the text gave `fts5: syntax error`. The words are quoted and the query is bound as a parameter.
- **Bash and YAML files are parsed again**: both grammars failed on every index and sync with `resolved is not a function`, because the WASM runtime lacked a few C library functions they import. They are now provided, and the files are indexed.
- **Lua files are parsed the same way every time**: the Lua scanner reads memory it has not initialised, so once the WASM heap had been used a parse could fail on comments and lose the first function of a file. Which files were affected depended on what had been parsed before them, so two indexes of the same project could differ. The grammar's `malloc` now returns zeroed memory (the import is renamed in the module's binary at load time; 7 of the 36 grammars import it).
- **Deleting nodes no longer leaves full-text entries behind**: the security cleanup deleted nodes before their `nodes_fts` rows, and `deleteFile` left the edges of the file's nodes. Both now remove the full-text entries first, and the edges with the nodes.
- **A new directory's files are synced**: `git status` was read without `-uall`, so a new directory was one entry that is not a source file. Paths are also read NUL-separated, so names with spaces or non-ASCII characters are no longer quoted.

### Added

- **Symbols and references for Terraform, YAML, shell and JSON configuration** ([#76](https://github.com/davide-desio-eleva/kirograph/issues/76)): these files were indexed with few or useless symbols (every Terraform block was a "namespace" named `resource` or `variable`, YAML and JSON gave none, a shell script gave its functions but no calls).
  - **Terraform**: blocks are named by address (`aws_s3_bucket.logs`, `var.region`, `module.vpc`, `local.name`, `output.arn`). Expressions reference what they use; a module call references the variables of the local module it calls, input by input; a `terraform_remote_state` references the backend that writes the same state `key`; a `.tfvars` value references its variable.
  - **YAML**: Helm `values.yaml` keys (`values.image.tag`) referenced from the chart's templates by `.Values.*`, `define` blocks referenced by `include` (`_helpers.tpl` is now read), chart dependencies; Kubernetes objects (`Deployment/web`); GitHub Actions jobs, their `needs` and the actions they use; docker-compose services and `depends_on`; the top-level keys of other YAML.
  - **Shell**: the files a script sources, and calls to its functions, also to functions of a sourced file.
  - **JSON configuration** (`package.json`, `tsconfig*.json`, `*.config.json`, `appsettings*.json`, files in `config/` or `.vscode/`, …): keys three levels deep, `package.json` scripts as functions that reference the scripts they run. Other JSON is not indexed.
  - These references resolve by exact qualified name, scoped to the Terraform module (its directory) or the Helm chart, so names that repeat across modules (`var.region`) are never linked across them.
- **`kirograph sync --full`** runs a sync in full even when nothing seems to have changed.
- **`kirograph sync --timings`** prints the time spent in each phase when the sync ends, so a slow sync on a real project shows which phase is slow.

### Performance

Measured on a 592-file project: a full index went from 26.9 s to 12 s, a sync of 200 changed files from 10.2 s to 5.0 s, and a sync with nothing to do from 9.3 s to 1.4 s. The graph produced is identical.

- **A sync with no changes no longer parses every file**: when git reported nothing (a clean tree, after a pull or a branch switch), the fallback scan parsed all indexed files and only then compared the hash. Unchanged files are now skipped by hash before they are parsed.
- **Files are written in batches**: an index or sync wrote each file in its own transaction, so every file paid a commit (an fsync and a lock round trip), more than half of a sync. Files are now written 20 at a time, or up to 3,000 rows, in one transaction. Each file is written in a savepoint, so a file that fails does not undo the others, and the write lock is held for a few tens of milliseconds at a time.
- **Deleting a file's symbols no longer scans the whole full-text index**: `nodes_fts` is an external-content table, but its rows were inserted without the node's rowid and deleted by the `id` column, which is not indexed, so each changed file cost a scan of the whole table: about 5 ms per file on a 17,000-node project, and more the larger the project. Rows now carry the node's rowid and are deleted by it. A one-time migration rebuilds the index on the first open (a second or two on a project of that size), which also repairs entries that older versions left out of line.
- **A sync that changed nothing skips reference resolution**: no node or reference is new, so there is nothing to find. It cost about half a second on a project of 17,000 nodes, and more on a larger one.
- **The resolver no longer scans every node for each unresolved reference**: that scan found nothing the indexed lookups before it had not already found.
- **A sync with nothing changed answers from a fingerprint**: the HEAD commit, the git status and the modification time and size of each changed file are stored after a sync without errors (`.kirograph/sync-state.json`). If the next sync finds the same fingerprint it returns at once, about 0.2 s instead of 1.4 s. The stored state is trusted for 10 minutes, because git does not report ignored files that KiroGraph may index. `sync-if-dirty` now also runs when the fingerprint changed, not only when the dirty marker is set, so edits made by an agent (which do not run the file-save hook) are seen. Outside a git repository every sync runs.
- **A full index parses on several cores**: parsing is about half of an index and runs on worker threads (up to 6, one core is left for the main thread) while the main thread writes the database. Results are taken in file order. Only for 100 files or more; set `KIROGRAPH_WORKERS=0` to parse in-process. A full index of a 600-file project went from 10.2 s to 6.5 s. If a worker fails, the file is parsed in-process. `sync` still parses in-process.
- **A sync with nothing to do takes 0.08 s**: `sync`, `sync-if-dirty` and `mark-dirty` load only their own module (the full CLI imported about a hundred command modules, most of the 100 ms start-up), and a sync checks the stored fingerprint before it opens the database or loads the library. The fingerprint now reads HEAD from `.git` instead of starting git, covers the configuration file as written (not its parsed form), and is tied to the database file, so a replaced database is never skipped. Together with the earlier changes a no-change sync went from 1.4 s to 0.08 s, with the embedding model no longer loaded for it.
- **Resolution is cheaper**: the resolver no longer reads the docstring column of every node (a third of the table's bytes, unused there), and the cross-language bridges take each file's nodes from the resolver's cache instead of one query per file per bridge. On a project of 600 files the resolving phase of a one-file sync went from 520 ms to 230 ms. A sync that changed only files the bridges do not read (anything but ts, tsx, js, jsx, m, mm, h, swift, java, kt, dart, package.json) skips them: 115 ms. The graph is identical.
- **A full index does not wait for the disk after each commit** (`synchronous=OFF` while it runs, restored after): about 10% faster. A killed process loses nothing; only a power loss during an index could, and an index is run again anyway. Syncs keep the normal setting.
- **Syncs with architecture, security, docs or data enabled are 20 to 40 times faster**: on a 600-file project with all of them on, a sync of one file went from 74 s to 1.8 s. Two causes.
  - Each of these phases wrote thousands of rows one at a time, and every write was its own transaction (about 10 ms each: a journal file created, synced and deleted). Their writes made outside a transaction now share one, committed whenever the code waits for I/O (so the lock is never held across a network call) and when the phase ends. Architecture went from 8.7 s to 0.3 s, and the security phase from 62 s to 11 s.
  - The security phase ran in full on every sync, including its network queries (OSV, EPSS). It now redoes only what the changes require: manifests, lock files and transitive dependencies when a manifest or lock file changed; the link from dependencies to code and reachability when source changed; vulnerability data after `securityEnrichMaxAgeDays` (7 by default) or when the manifests changed. A sync that changed neither skips the phase. An index still runs everything.
- **`sync` and `sync-if-dirty` use a running MCP server**: a hook started a second process that opened the same database as the server and contended with it for the lock. When an MCP server is running for the project, the command now asks it to do the sync over a private local socket (`kirograph-<id>.sock` in the temporary directory, mode 0600, a named pipe on Windows) and exits. The server accepts nothing but a sync request. If there is no server, or it does not answer, the command syncs in-process as before. Not used with `--files`, `--progress` or `--timings`.
- **Documentation embeddings are made once**: every sync embedded every documentation section again, one model call each (tens of milliseconds on a CPU), and loaded the model to do it, even when no document had changed. Only new and rewritten sections are embedded now, and the model is not loaded when there are none. Vectors of sections that no longer exist are removed.
- **The architecture analysis runs only when its inputs changed**: it rebuilt every `arch_*` table on every sync. It is now skipped when no file was added, changed or removed and the manifests (paths, sizes, modification times) and the configuration are as at the last run (`.kirograph/architecture-state.json`).
- **The code embeddings are checked only when something changed**: every sync loaded the id of every embedded node and paged through every embeddable node to find nothing to do, after loading the model. The model is now loaded only when a file changed or an embedding is missing, and the pass is skipped when no file changed and the last one ran to the end (`.kirograph/embeddings-state.json`).
- **A folder that holds several repositories gets the fast path**: it is fingerprinted repository by repository, plus the files outside them, so a sync with nothing to do returns at once there too. A folder inside a repository is fingerprinted on its own files.
- **Each sync lists the workspace's files once**: the documentation, data, architecture and security phases each walked the tree, and a sync with nothing reported by git scanned it twice. They now share one list per sync. The exclude patterns are compiled once instead of for every file checked, and the search for repositories does not enter `node_modules`.
- **Rows are inserted in groups**: nodes, edges and unresolved references are written with multi-row statements, and the resolver batches its writes. A full index is 5 to 10% faster.
- **Embeddings are not looked up when disabled**: the nodes of every file were read to find embeddings to delete, even with embeddings off.
- **Prepared statements are reused**: the WASM driver prepared and finalized a statement on every query.
- **The writer marker is refreshed at most once a second** instead of being created and removed for every write. A marker now counts as live only while its process is alive and it was refreshed in the last 30 seconds, so an idle process no longer keeps a dead writer's lock in place.

## [1.4.6] - 2026-10-14: Fastify routes are detected, SQL false positives on tagged templates are gone

### Added

- **Route extraction for Express and Fastify** ([#66](https://github.com/davide-desio-eleva/kirograph/issues/66)): route registrations are now read from the AST (`app|router|fastify|server|api` or the plugin's first parameter, `.get/.post/...('/path', ..., handler)`, `.route({ method, url, handler })`). Each route links to its handler, so `attack-surface`, `reachability` and `vulns` see the routes that reach a vulnerable dependency.
- **Fastify framework detection**: a project with `fastify` in `package.json` is detected as `fastify`, not `express`.
- **Plugin prefixes** are applied across files and nested plugins: `register(plugin, { prefix })` in its own module, aliased or namespace imports, default exports, `require()`, and inline plugins. A route reads as its full path (`GET /api/v1/users/:id`).
- **First-argument classification** for SQL sinks (`argKind`): JS/TS, Python, Java, Go, C#, PHP, Ruby, Rust and Kotlin. A Drizzle `sql\`...\`` template, a literal with no interpolation, or a query with bound parameters is `parameterized` or `static`; string concatenation, interpolation and formatting are `dynamic`.

### Fixed

- **`security flows` no longer flags Drizzle `sql\`\`` templates as SQL injection** ([#67](https://github.com/davide-desio-eleva/kirograph/issues/67)): the `sql-injection` detector reports only dynamic first arguments. Calls through a package binding also link to that package's dependency, so the usage counts for reachability.
- **Dependency references no longer accumulate on re-index**: the security integrator rebuilds its `imports` and `references` edges into dependency nodes on every run.

## [1.4.5] - 2026-10-11: every command closes the graph, on success, error and exit

### Fixed

- **The database handle and WAL are released on every exit path** ([#61](https://github.com/davide-desio-eleva/kirograph/issues/61)): commands closed the graph only on the success path, so a thrown error or a `process.exit()` call left the SQLite handle open. Open instances are now tracked, and a process `exit` hook closes whatever is still open. This covers success, thrown errors and every `process.exit()` call, without editing each command.
- **`KiroGraph.close()` is idempotent**: a second call used to throw `Database already closed`. It now does nothing.
- **`close()` no longer deletes another process's lock**: it used to release `kirograph.lock` unconditionally, so a read-only command (`query`, `status`, …) closing its own handle could remove the lock of a sync running elsewhere. The lock is released by the indexing pipeline around each index/sync, as before.
- If `vectors.initialize` fails while opening a graph, the database handle is released before the error is rethrown.

## [1.4.4] - 2026-10-11: process lock acquire is atomic

### Fixed

- **`LockManager.acquire()` is atomic and no longer overrides a live or unreadable lock** ([#60](https://github.com/davide-desio-eleva/kirograph/issues/60)): the lock is now created with an exclusive open, so two processes starting together can no longer both take it and index the same database. A lock file that exists but cannot be read is refused instead of overwritten. A lock owned by another user (`EPERM` on the liveness probe) counts as held, not stale; only a missing process (`ESRCH`) or an expired lock is taken over, through a temp file and rename.

## [1.4.3] - 2026-10-11: `withGraph()` closes the database on error

### Added

- **`withGraph(projectRoot, fn)`** (exported from `src/index.ts`): opens the graph, runs `fn`, and closes the handle in a `finally`, so the database and its WAL are closed whether the operation succeeds or throws. The `kirograph index` command uses it as the reference call site.

### Fixed

- **Command flows no longer leak the database handle when the operation throws** ([#61](https://github.com/davide-desio-eleva/kirograph/issues/61), partial): other commands still open the graph and close it only on the success path. They will move to `withGraph()` in follow-up changes.

## [1.4.2] - 2026-10-11: stale vulnerability flag clears, no mutex leak on lock contention

### Fixed

- **`vuln_data_stale` is cleared after a successful query** ([#57](https://github.com/davide-desio-eleva/kirograph/issues/57)): a dependency whose vulnerability query failed once (offline, or during an EPSS/OSV outage) stayed flagged stale forever, even after later successful syncs. A dependency whose adapters all answer without error now has its flag reset, and it is removed from the stale list for that run.
- **In-process mutex no longer leaks when the file lock is held by another process** ([#58](https://github.com/davide-desio-eleva/kirograph/issues/58)): `IndexPipeline` acquired the file lock outside the `try` that releases the mutex, so a contended lock deadlocked every later `indexAll`/`sync` in the long-lived MCP server (`serve --mcp`). The mutex is now released before the error is rethrown, and the file lock is only released by the call that actually acquired it.

## [1.4.1] - 2026-10-11: `unlock` clears the database lock

### Fixed

- **`kirograph unlock` releases `kirograph.db.lock`** ([#55](https://github.com/davide-desio-eleva/kirograph/issues/55)): the "Database is locked" error points at `kirograph.db.lock` and tells you to run `unlock`, but `unlock` only removed the process lock, so the advice printed `No lock file found.` while the database stayed locked. It now releases both locks. The database lock is only cleared when no live indexer holds the process lock; if a sync/index is running, both locks are left in place and a warning is printed.

## [1.4.0] - 2026-10-04: strands-decider — local classification backend *(experimental)*

A second typed-classification backend alongside jev, selectable per module. ⚠️ **Experimental.** [strands-decider](https://github.com/strands-labs/strands-decider) is a small, fast decision model ("system one") that runs **locally** — no API key, no cloud, no data leaving the machine. Its `POST /v1/systemone` endpoint is wire-compatible with jev's (same `{state, model, questions}` body, same Choice/Score/Noul answers), so the two backends are interchangeable: the three `*Mode` toggles now accept `'strands'` wherever they accept `'jev'`. Pick `'strands'` for local-only classification, `'jev'` to avoid running a model server. Both are opt-in and off by default; each toggle falls back to its existing behavior when the chosen backend is unreachable.

### Added

- **`memoryRelationMode: 'strands'`**, **`wikiContradictionMode: 'strands'`**, **`securityAuthDetectionMode: 'strands'`** ⚠️ *experimental*: identical behavior to the respective `'jev'` modes (auto-classify + auto-judge relations; judge FTS-similar wiki pairs; backstop the attack-surface auth heuristic), but the judgment is made by a local strands-decider server instead of the jev cloud API.
- New config: `strandsBaseUrl` (default `http://127.0.0.1:8000`, the `strands-decider serve` default) and `strandsModel` (default `'StrandsAgents/strands-decider-2B-hobson-v19'`). No API key — the local server is unauthenticated.
- `src/jev/strands-client.ts`: `StrandsClient`, an HTTP client for `POST /v1/systemone` that sends **no** `Authorization` header. `src/jev/types.ts` now exports a `DecisionClient` interface implemented by both `JevClient` and `StrandsClient`; `src/jev/factory.ts` (`createDecisionClient`) selects the backend by mode. The three classification helpers (`classifyRelationWithJev`, `checkContradictionWithJev`, `checkAuthWithJev`) now take a `DecisionClient`, so they run unchanged against either backend.
- Installer: the classification prompt is now a three-way choice — off (default), jev (cloud, needs `JEV_API_KEY`), or strands-decider (local, no key). Strands setup prints the `strands-decider serve` command instead of creating a `.kirograph/.env`.
- `test/strands/`: a local mock strands-decider server (`mock-server.js`) and `test.sh` covering all three integrations end-to-end. The mock rejects any request carrying an `Authorization` header, pinning the no-auth contract of `StrandsClient`.
- `test/benchmark-jev-strands/`: a benchmark (`benchmark.mjs` + `run.sh`) comparing jev and strands-decider across the three production question shapes — per-use-case latency (mean/p50/p95/min/max), batched-request efficiency, and answer agreement. Runs against the bundled mocks with zero setup, or real endpoints via `JEV_API_KEY` / `STRANDS_BASE_URL`.

### Fixed

- The CLI commands `kirograph wiki lint`, `kirograph attack-surface`/`security export`, and `kirograph mem conflicts compare` now forward the strands config fields (and accept `'strands'` mode), so the local backend works from the CLI, not only the MCP tools.

## [1.3.0] - 2026-09-22: jev-powered classification *(experimental)*

Three `*Mode: 'jev'` toggles, opt-in and off by default. ⚠️ **Experimental.** [jev](https://docs.typesafe.ai) (TypeSafe's System One) is a fast typed-classification model — it returns a calibrated Choice/Score/Noul answer for one narrow question, instead of a full agent turn spent reasoning out the same kind of decision. Each toggle replaces a place where KiroGraph either delegated a narrow classification to the calling agent, or used a fragile keyword/substring heuristic, with an actual judgment call. Unlike KiroGraph's other opt-in modules, jev is a new dependency on a paid third-party API — the only KiroGraph feature requiring one — and its classification quality and API stability haven't been exercised in production yet. Each toggle falls back to its existing non-jev behavior when unset.

### Added

- **Memory (`memoryRelationMode: 'jev'`)** ⚠️ *experimental*: `kirograph_mem_compare`/`kirograph mem conflicts compare` previously computed nothing itself — the agent had to reason out the relation type (`supersedes`/`conflicts_with`/`compatible`/`scoped`/`related`/`not_conflict`) and confidence manually, then call `kirograph_mem_judge` to confirm its own answer, burning a full agent turn for a 6-way classification. With `relation` omitted, KiroGraph now classifies it via jev in one call and auto-judges it when confidence is at or above `memoryRelationConfidenceThreshold` (default `0.8`); below that, it's inserted `pending` exactly as before, for review via the existing judge flow. Default mode (`'agent'`) is unchanged — `--relation` stays required.
- **Wiki (`wikiContradictionMode: 'jev'`)** ⚠️ *experimental*: `wiki lint`'s contradiction check was a keyword heuristic (co-occurring negation words like `instead of`/`superseded` on FTS-similar pages). In jev mode, each FTS-similar candidate pair is judged by jev instead, reported only when confidence is at or above `wikiContradictionConfidenceThreshold` (default `0.7`). Candidate selection is unchanged; only the judgment is.
- **Security (`securityAuthDetectionMode: 'jev'`)** ⚠️ *experimental*: `attack-surface`'s `isAuthenticated` heuristic (substring match against a fixed name list) silently misclassifies a custom-named auth wrapper (e.g. `withSession`) as unauthenticated. In jev mode, only when the heuristic finds nothing does KiroGraph ask jev to confirm/override using the route + call-path names — the heuristic's positive matches are trusted as-is and never re-checked, keeping this cheap.
- New shared config: `jevApiKey` (falls back to `JEV_API_KEY` in `.kirograph/.env`, then in the real environment), `jevBaseUrl` (override for a local mock server or self-hosted deployment), `jevModel` (default `'jev-latest'`).
- **`.kirograph/.env`**: `loadConfig()` now loads `KEY=VALUE` pairs from `.kirograph/.env` into `process.env` on every command (a variable already set in the real environment is never overridden) — the way to give a project a real `JEV_API_KEY` without committing it to `config.json`. Minimal built-in parser, no new dependency.
- `src/jev/client.ts`: thin `JevClient` HTTP client for `POST /v1/systemone`, plus `createJevClientFromConfig()`.
- `test/jev/`: a local mock jev HTTP server (`mock-server.js`) and a `test.sh` covering all three integrations end-to-end. Auto-detects mode from `JEV_API_KEY`: unset → mock server, exact-value assertions (no real API key or network access needed, e.g. in CI); set → the real API, with the key routed through `.kirograph/.env` to exercise that loading path too, and exact-value assertions relaxed to warnings for whatever depends on the live model's own judgment (wiring-level assertions — valid relation type, confidence in range, DB persistence consistent with what was returned, clean error handling — stay hard failures in both modes).
- **Installer**: `kirograph install` now asks whether to enable jev-powered classification once at least one of the three modules it attaches to (Memory, Wiki, Security) is enabled — skipped entirely otherwise, since there's nothing for it to classify. Offered in `full`, `profiles`, and `custom` install modes (not `core`, which never turns on those modules). Available for `Full` and any `profiles` preset that enables Memory/Wiki/Security, not just `Custom`. Accepting it sets the relevant `*Mode: 'jev'` flags only for the modules actually enabled by that install. When accepted, the installer creates `.kirograph/.env` with a `JEV_API_KEY=` placeholder (never overwriting an existing one), appends it to the project's `.gitignore` if one exists, and prints a final setup step after installing: where the file is, what to set, and where to get a key. `ensureJevEnvFile()` in `src/bin/installer/common.ts`.

## [1.2.3] - 2026-09-22: `security flows` SQL injection detection gaps, found by testing against OWASP Juice Shop

### Fixed

- **Security (`security flows` SQL injection heuristic)**: `_detectSqlInjection` required the *caller's own function name* to contain a substring like `handle`/`controller`/`route`/`request`/`req`/`endpoint`/`action`/`handler` before it would report anything, on top of already requiring the callee to be a known raw-query method name (issue #39 follow-up — a reporter noted they got zero findings on real projects and suggested validating against a known-vulnerable app to tell "clean" from "broken"). Validated against OWASP Juice Shop: this caller-name gate silently missed both of its best-known SQL injections — `login()` and `searchProducts()` in `routes/login.ts`/`routes/search.ts` call `sequelize.query()` directly (zero call-graph hops), but neither function name matched the allowlist. The callee name was already the specific signal (a short, deliberate list of raw-query method names); gating on the caller's name on top of that was a leaky proxy for "receives user input" that excluded ordinarily-named repository/service/route-closure functions holding real vulnerable code. The caller-name filter is removed; the existing sanitize/escape/parameterize-call filter still suppresses properly-guarded callers.
- **Patterns (`sql-injection-template-js`, `sql-injection-concat-js`)**: the AST pattern rules for `$DB.query(...)`/`.execute(...)`/`.run(...)`/`.exec(...)` only matched calls with *exactly* one argument (the SQL template literal or concatenation, with nothing after it). A call with a trailing options argument — e.g. Sequelize's `sequelize.query(sql, { model, plain: true })`, a very common real-world shape — didn't match at all. This is exactly why `enablePatterns` still missed Juice Shop's `login.ts` SQL injection even after it caught the arity-1 `search.ts` one: verified directly with `@ast-grep/napi` that `$DB.query(\`$$$\`)` matches a 1-arg call but not a 2-arg one, while adding a `$DB.query(\`$$$\`, $$$REST)` variant to each rule's `any:` list catches both without any false-positive change to the 1-arg case.

## [1.2.2] - 2026-09-22: Maven license inheritance through parent POMs

### Fixed

- **Security (Maven license detection)**: `kirograph licenses` still reported the large majority of Maven dependencies as `unknown` even after the 1.2.1 per-dependency-POM fix below (issue #39 follow-up, found by diffing `kirograph licenses` against Trivy on a real Spring Boot project: 51 packages `unknown` in KiroGraph but resolved by Trivy — Netty, Jackson datatype/module, `commons-codec`/`commons-io`/`commons-logging`, `byte-buddy`, `slf4j-api`, the Azure SDK, etc.). Root cause: Maven POMs very commonly omit `<licenses>` entirely and inherit it from a `<parent>` POM instead — sometimes several levels up (e.g. `commons-codec` -> `commons-parent` -> the ASF parent POM, none of which repeat the license already declared higher up the chain). `findLocalMavenPomLicense` only ever read the dependency's own POM, so any package relying on parent-POM inheritance (the norm, not the exception, in multi-module Maven projects) was reported `unknown` regardless of whether the license was actually knowable from the local Maven repository. It now walks the `<parent>` chain (also from local POMs only, no network calls), trying each ancestor's `<licenses>` block in turn up to 10 levels, and stops as soon as one is found — the same "real local data only, never invents a license" philosophy as before.
- **Security (Maven multi-license)**: a POM declaring more than one `<license>` entry (dual-licensed packages, e.g. `org.hdrhistogram:HdrHistogram` under Unlicense/CC0/BSD-2-Clause) only had its first license captured; the rest were silently dropped. `extractMavenLicense` now collects every `<license><name>` in the block and joins them with `" OR "`, matching the SPDX-expression style already used for npm/Cargo license strings.

## [1.2.1] - 2026-09-22: Correct per-dependency license detection (npm + Maven)

### Fixed

- **Security (license detection)**: `kirograph licenses` reported almost every dependency as `unknown`, and the handful that did show a license could show the *wrong* one (issue #39 follow-up, reported after testing 1.1.1 against real Spring Boot and React projects). Root cause: `parseNpmManifest`/`parseMavenManifest` read the license from the **project's own** `package.json`/`pom.xml` and applied that single value to every dependency it declared — not each dependency's own license. A project with no `license` field produced `unknown` for everything; a project that did declare one had it silently bleed onto unrelated third-party packages, which also made `kirograph licenses --deny`/`--warn` policy checks meaningless (they'd match the project's own license, never a dependency's real one). Purely transitive-only packages — the majority of any dependency tree — never got a license at all, regardless of this bug, since that code path never touched the field.
  - **npm**: now reads each dependency's own `license` field from `package-lock.json`'s per-package `"packages"` entries (present since npm v7 lockfile v2/v3, populated from that package's own `package.json` when npm generated the lock) — for both direct and transitive-only dependencies. No network call, no `node_modules` read required. pnpm/yarn lock files don't carry an equivalent structured field, so those stay `unknown` as before.
  - **Maven**: now reads each dependency's own POM from the local Maven repository (`~/.m2/repository/<groupId>/<artifactId>/<version>/<artifactId>-<version>.pom`, respecting `~/.m2/settings.xml`'s `<localRepository>` override), the same local-file-only philosophy already used for `dependency-tree.txt`. Only covers dependencies that have actually been resolved locally (i.e. the project has been built at least once) — a clean-checkout CI run with an empty local repo still reports `unknown`, same as before this fix, rather than guessing.
  - Neither ecosystem ever applies the *project's own* declared license to a dependency anymore.

## [1.2.0] - 2026-09-22: Opt-in typed schema validation for memory fields and wiki frontmatter

Inspired by [tmd](https://github.com/alfonsograziano/tmd) (Typed Markdown): validating structured fields against a JSON Schema per kind/type, registered by dropping a schema file in a directory — no index to maintain, and a kind/type with no schema registered is simply never validated. Both features are off by default and fully additive: existing memory writes and wiki pages are completely unaffected until explicitly opted in.

### Added

- **Memory (`memorySchemaValidation`)**: observations can now carry a `fields` object — structured data beyond the free-text `content` — passed via `--fields '<json>'` on `kirograph mem store` or the `fields` parameter on the `kirograph_mem_store` MCP tool. When `memorySchemaValidation` is enabled, `fields` is validated against `.kirograph/memory-schemas/<kind>.schema.json` when a schema is registered for that `kind`; a kind with no schema file is never validated. Violations are rejected with every problem named (`MemorySchemaError`), the same rejection pattern as `memoryStrictWrites` — the two flags are independent (one validates `kind`/`tags`, the other validates `fields`). `fields` is stored as a new `fields` column on `mem_observations` (JSON-serialized) regardless of whether validation is on, so it's freely settable even without a schema.
- **Wiki (`wikiTypedPages`)**: a wiki page may now start with an optional YAML frontmatter block declaring `_type: <type>` plus arbitrary fields. When `wikiTypedPages` is enabled, `wiki lint` (CLI and the `kirograph_wiki_lint` MCP tool) validates a typed page's frontmatter against `.kirograph/wiki-schemas/<type>.schema.json`, reporting violations as a new `schema_error` lint issue kind. Pages without frontmatter, or with a `_type` that has no schema registered, are never validated — untyped prose pages (the existing wiki model) are completely unaffected.
- `src/shared/json-schema.ts`: new minimal JSON Schema subset validator (`type`, `enum`, `required`, `properties` (recursive), `items`, `additionalProperties`, `pattern`, `minLength`/`maxLength`, `minimum`/`maximum`, `format: "date"`) with no runtime dependency (no ajv), shared by both features. Unknown schema keywords are ignored rather than rejected.
- `src/shared/yaml.ts`: the minimal YAML parser previously inlined in `src/patterns/loader.ts` extracted into a shared module, reused by wiki frontmatter parsing.

## [1.1.1] - 2026-09-22: Transitive dependency scanning across all ecosystems, Maven BOM/transitive resolution, reachability persistence + false-negative fixes, `reachability --explain`, tree-sitter Parser/Tree leak fix

### Added

- **`kirograph reachability <target> --explain`** (issue #39 follow-up): prints a plain-English sentence explaining *why* the verdict was reached — which of five distinct code paths in `ReachabilityAnalyzer.analyze()` produced it (a real path found; the vulnerability isn't linked to any dependency; the dependency has zero call-graph signal at all; the traversal hit unresolved imports; the project has no entry points; or a clean no-path-found). Previously the reason had to be inferred from the verdict plus whatever paths/unresolved-symbols happened to be non-empty — for the new `under_investigation`/no-call-graph-signal case below, that list is empty, so there was no way to tell *why* short of reading the source. `explainReachability()` is exported from `src/security/reachability.ts` for reuse. The `kirograph_reachability` MCP tool now always includes the explanation (no flag needed there).

### Fixed

- **Security (npm)**: dependencies that only exist as transitive entries in `package-lock.json` (e.g. `elliptic`, `qs` several levels deep under `node-polyfill-webpack-plugin`/`body-parser`/`express`) never became a `Dependency_Node` and silently skipped vulnerability scanning entirely, even though `npm audit` correctly walks the full tree (issue #39 follow-up). `parseNpmManifest` now also emits every package present in the lock file's resolved list that isn't already a direct dependency, covering `package-lock.json` (lockfile v1/v2/v3), `pnpm-lock.yaml`, and `yarn.lock`.
- **Security (Cargo, Gradle, NuGet, RubyGems, Composer, Pub, Hex)**: same class of gap — the manifest plugins for `Cargo.lock`, `gradle.lockfile`, `packages.lock.json`, `Gemfile.lock`, `composer.lock`, `pubspec.lock`, and `mix.lock` only used the lock file to resolve versions for packages already declared directly in the manifest, discarding every purely transitive package. Extended the same fix to all seven. Swift already used `Package.resolved` as its authoritative full list and needed no change; `requirements.txt` has no dependency-tree format and remains `incomplete` by design, matching Go's existing behavior.
- **Security (Maven)**: two compounding gaps meant `kirograph vulns` reported "No vulnerabilities found" for a real Spring Boot project with known CRITICAL CVEs (issue #39 follow-up). First, `<dependency>` entries with no explicit `<version>` — the common case for anything managed by a BOM parent like `spring-boot-starter-parent` — never got a resolved version and were silently filtered out before any OSV query happened; transitive-only packages (e.g. `tomcat-embed-core`, pulled in via `spring-boot-starter-web`) never appeared in `pom.xml` at all, so they were invisible to scanning regardless. Maven has no lock file, so `parseMavenManifest` now reads a pre-generated `mvn dependency:tree -DoutputFile=dependency-tree.txt` text file (next to `pom.xml`, or under `target/`) as the closest static equivalent — it fills in resolved versions for BOM-managed dependencies and adds transitive-only packages, mirroring how the npm plugin layers `package-lock.json` on top of `package.json`. Second, `<dependencyManagement>` entries (BOM imports, version overrides) were being matched by the same `<dependency>` regex used for real dependencies and miscounted as direct project dependencies — fixed by stripping that block before scanning. `kirograph vulns` now also hints at the `mvn dependency:tree` command when Maven dependencies are still unresolved.
- **Security (reachability persistence)**: `ReachabilityAnalyzer.analyze()` computed a verdict but only persisted it to `sec_reachability` on its main success path — the two early-exit cases (no dependency link found, or zero entry points anywhere in the project) returned a verdict in memory without ever writing it to the database. Since `kirograph vulns` reads the verdict via a `LEFT JOIN` on that table, affected vulnerabilities showed `[pending]` forever, no matter how many times `kirograph index` was rerun (issue #39 follow-up, surfaced once the Maven fix above made real Java vulnerabilities scannable for the first time).
- **Security (reachability false negative)**: a dependency that's never explicitly imported or called anywhere in the indexed code — e.g. an embedded servlet container like `tomcat-embed-core`, wired in via classpath scanning/reflection rather than an explicit reference — has zero incoming `calls`/`imports`/`references` edges in the graph. The reverse BFS from such a dependency was a guaranteed no-op (always "no path, no unresolved imports"), so it fell through to `not_affected` regardless of whether the code was actually analyzed (issue #39 follow-up). The call graph has no signal about the dependency at all in this case, which is exactly what `under_investigation` is for — `ReachabilityAnalyzer` now checks for zero incoming traversal edges before running the BFS and reports `under_investigation` immediately when that's the case. Dependencies that are referenced somewhere but genuinely unreachable, or genuinely reachable, are unaffected.
- **Security (Python manifest dispatch)**: `pyproject.toml` was silently falling back to version-less extraction instead of using its own dedicated plugin, because the manifest adapter only checked the *wrapped* plugin keyed to the arch parser's name (pip's, which correctly declines `pyproject.toml`) before giving up on version info — standalone plugins were never checked as a fallback. Fixed in `src/security/manifest/adapter.ts`.
- **Security (Python discovery)**: `requirements.txt` was never actually discoverable as a manifest file at all — the Python architecture parser's `manifestFiles` never listed it (only the security plugin's own, unused-for-discovery list did). Added it to `src/architecture/manifest/python.ts`.
- **Security (OSV)**: `kirograph vulns` displayed every vulnerability found through the default (batch) enrichment path as `unknown` severity with a flat `[Risk: 0.6]`, regardless of real severity. OSV's `/v1/querybatch` endpoint returns only `{ id, modified }` per match by design — no CVSS, no EPSS-relevant data, no summary, no fixed version — and the adapter never followed up with a detail fetch. `queryBatch()` now collects the unique vulnerability IDs found across a batch and fetches full details for each via `GET /v1/vulns/{id}` (deduplicated across shared advisories, bounded concurrency), falling back to the stub if an individual detail fetch fails. Distinct from the CVSS-vector parsing bug fixed in 1.0.0 (issue #39/PR42): that fix works once severity data arrives, but the batch path never delivered any, so it went unnoticed until verified against this fix.
- **Security (npm duplicate versions)**: a package name can resolve to more than one distinct version in the same npm tree (e.g. a patched `qs@6.16.0` at the top level alongside a vulnerable `qs@6.15.3` nested under `body-parser`) — a Dependency_Node only records one `resolved_version`, so only that copy was ever checked against OSV, silently missing vulnerabilities that only affect the other installed copy. `VulnerabilityDatabaseClient` now runs a follow-up pass (`enrichDuplicateVersions`) that finds every other distinct version present in `package-lock.json` (new `findNpmDuplicateVersions` in the npm plugin) and checks each of them too, linking any additional findings to the same dependency — without changing what's stored as `resolved_version` or any DB schema. npm-only for now; scoped to the project-root `package-lock.json` (not per-package lock files in a monorepo, nor pnpm/yarn).
- **Extraction**: `kirograph sync`/`index` could hang or balloon in memory on large repos with many changed files. `getParser()` creates a fresh `web-tree-sitter` `Parser` per file, and `extractFile()`/`extractNotebook()` call `parser.parse()` to get a `Tree` — both are WASM-backed objects whose linear memory isn't reclaimed by JS garbage collection, only by their explicit `.delete()` lifecycle methods, which the extraction path never called. Every parsed file (and every parsed notebook) permanently leaked its `Parser` and `Tree`, so `sync` runs touching thousands of files accumulated unbounded WASM memory until the process stalled or was killed. Both `extractFile()` and `extractNotebook()` now wrap parsing in `try/finally` blocks that call `tree.delete()` and `parser.delete()` on every exit path, including early returns (unparseable YAML templates, WASM parse crashes) and thrown errors. Verified with a synthetic 300-iteration `extractFile()` harness: `external` memory (where WASM/native allocations are tracked) grew unboundedly before the fix (33.7 MiB → 57 MiB) and stayed flat after it (33.7 MiB constant).

## [1.1.0] - 2026-09-21: Opt-in memory write validation + wiki link-graph navigation

Both features are ports of ideas from [IWE](https://github.com/iwe-org/iwe) (a markdown knowledge-graph tool with an LSP and schema-validated agent writes), scaled down to fit KiroGraph's existing memory and wiki modules rather than adopting IWE's document model or LSP server wholesale.

### Added

- **Memory**: new `memoryStrictWrites` config flag (default `false`). `kirograph_mem_store` / `kirograph mem store` / `MemoryManager.store()` never validated their input at runtime — `kind` is typed as a fixed 6-value union in `MemObservationInput`, but every call site cast through `any` with no check, so an arbitrary string silently landed in the `kind` column and broke every downstream consumer that pattern-matches against the known set (search filters, watchmen's passive-capture kind map, timeline rendering). The MCP tool's declared JSON schema documents an `enum`, but nothing server-side enforced it. When enabled, `memoryStrictWrites` validates `kind` against the known enum and rejects blank tags, naming the violation instead of silently corrupting the store or crashing opaquely. Off by default — existing free-form agent writes are unaffected. Inspired by IWE's `expect`-guarded, schema-validated MCP writes.
- **Wiki**: `kirograph wiki links <slug>` — shows outgoing, broken, and incoming `[[slug]]` links for a page (text or `--format json`). `kirograph wiki rename <from> <to>` — moves the page's file and rewrites every `[[oldSlug]]` reference across the wiki, including the page's own content for hub pages that link to themselves; rejects renaming onto an existing slug or a missing source page. KiroGraph's wiki module already writes real `.md` files with `[[slug]]` cross-references and `wiki lint` already detects broken links and orphans — these two commands build backlink lookup and a safe rename on top of that existing link graph, CLI-first, rather than standing up a full LSP server (IWE's version of this is real editor go-to-definition/find-references/rename). `lint.ts` now reuses a shared `extractLinks()` helper (`src/wiki/links.ts`) instead of its own duplicate link-parsing regex loop.

## [1.0.0] - 2026-09-18: First stable release — Command Code integration, WASM bundling, crash recovery & security fixes

### Added

- **Installer**: new `commandcode` target for [Command Code](https://commandcode.ai) CLI (issue #30). `kirograph install --target commandcode` registers the MCP server in the project-scoped `.mcp.json` (Command Code auto-discovers it) and writes a KiroGraph instructions block into `AGENTS.md`. Auto-detected via `~/.commandcode/` or the `command-code` binary on PATH, and cleaned up by `kirograph uninit --target commandcode`.

### Fixed

- **Installer (Windows)**: generated hooks and agent configs no longer emit bash-only shell syntax that breaks on Windows `cmd.exe` (issue #40). Commands were producing `2>/dev/null`, `2>&1 > /dev/null`, and `|| true`, none of which `cmd.exe` understands (`/dev/null` is treated as a literal path, `true` is not a valid command). Added a `silentCommand()` helper in `src/bin/installer/common.ts` that detects the host OS at init time and emits `>/dev/null 2>&1 || true` on POSIX or `>nul 2>&1 || exit /b 0` on Windows. Applied across the Kiro Stop/watchmen/wiki hooks, the CLI agent config, and all affected editor targets (Claude, Cursor, Copilot, Codex, Antigravity, Devin, Gemini CLI, Windsurf, OpenCode). Added a `test/hooks` suite that asserts `silentCommand()` and the generated hook/agent files emit the correct POSIX and Windows (`win32`-simulated) forms with no cross-platform regression.
- **Build**: mainstream language WASM parsers (TypeScript, Go, Python, Java, C#, etc.) are now bundled into `dist/extraction/wasm/` during build, so grammars resolve even when `node_modules` isn't reachable at runtime (e.g. a dist-only or pruned deploy). Underscored grammar filenames (e.g. `tree-sitter-c_sharp.wasm`) are also written under the de-underscored name `resolveWasmPath()` expects (`tree-sitter-csharp.wasm`), fixing silent zero-symbol extraction for C# in that scenario.
- **Extractor**: `parser.parse()` is now wrapped in try/catch for WASM RuntimeError. A single malformed file no longer crashes and poisons the entire language.
- **Extractor**: Helm Go template files (`.yaml` containing `{{`) are detected and skipped before tree-sitter parsing, preventing WASM "memory access out of bounds" crashes.
- **Extraction (TypeScript)**: `abstract class` declarations are now indexed as `class` nodes (issue #34). The tree-sitter TypeScript grammar parses an abstract class as `abstract_class_declaration`, a distinct node type from `class_declaration`, which the extractor's node-type map didn't handle — so abstract classes (and the correct containment of their members) were silently dropped from the graph. Regular classes and Java abstract classes were unaffected. Also populated the previously-unset `isAbstract` flag for abstract classes across TypeScript, Java, C#, Kotlin, and PHP.
- **Pipeline**: language poisoning is now threshold-based (3 consecutive crashes required) instead of immediate. Crash count resets on successful parse.
- **Indexing**: `sync`/`index` no longer crash with `Aborted()` on projects containing large compiled bundles (issue #33). `maxFileSize` is now enforced with a cheap `fs.stat` in the scanner, so oversized files are dropped **before** being read into memory or handed to the tree-sitter WASM parser (which aborts the whole process on multi-MB files). A defensive size guard was also added in `extractFile` to cover callers that bypass the scanner (e.g. git-changed-file sync): oversized files are recorded as tracked-but-unparsed instead of crashing. The default `exclude` list now covers common compiled output and build artifacts (`**/*.min.js`, `**/*.min.css`, `**/*.bundle.js`, `**/*.map`, `**/out/**`, `**/.next/**`, `**/.nuxt/**`, `**/.vite/**`, `**/.svelte-kit/**`, `**/public/build/**`, `**/Resources/Public/**`), and the previously non-recursive `*.min.js` pattern is now `**/*.min.js` so nested bundles are matched.
- **Security**: vulnerabilities were all displayed as `LOW` with `[Risk: 0.0]` regardless of their real severity (issue #39). OSV returns CVSS severity as a *vector string* (e.g. `CVSS:3.1/AV:N/AC:L/...`), but the adapter only handled a plain number — `parseFloat` on a vector yields `NaN`, so every score silently fell back to `0` → `LOW`. Added a proper CVSS v3.0/3.1 base-score computation from the vector, a fallback to the coarse `database_specific.severity` (GHSA) when no CVSS vector is present, and made unknown severities render as `unknown` (null) instead of a false `LOW`. The `kirograph vulns --severity` filter bands are now half-open and mirror the display buckets exactly (CRITICAL ≥ 9.0, HIGH ≥ 7.0, MEDIUM ≥ 4.0, LOW < 4.0), fixing `--severity low` returning nothing while everything displayed as LOW; `kirograph vulns` now also hints that `[pending]` verdicts are resolved by `kirograph index`.
- **Security**: manifest scanner now respects config `include`/`exclude` patterns. Modules not in the include array are no longer scanned for vulnerabilities.
- **Security**: reachability analysis uses reverse BFS (O(V+E) per vulnerability) instead of forward BFS from every entry point (O(entryPoints×(V+E))). Orders of magnitude faster on large codebases. The `under_investigation` verdict is preserved: when the traversal hits unresolved imports (dynamic dispatch, reflection, unindexed code) and no entry-point path is found, the vulnerability is reported as `under_investigation` rather than `not_affected`.
- **Security**: EPSS batch size reduced from 500 to 100 CVEs per request to avoid HTTP 414 (URI Too Long).
- **Security**: added `python` → `PyPI` and `csproj` → `NuGet` to OSV ecosystem mapping.
- **Frameworks**: framework detection now searches indexed file paths and up to 2 levels of subdirectories when root-level config files aren't found. Fixes detection of Angular and Docker Compose in multi-root workspaces. FastAPI detection works when `requirements.txt` containing `fastapi` is within the 2-level scan depth.

## [0.28.1] - 2026-07-03: Installer — semantic embeddings prompt available in every install mode

### Changed

- **`promptConfigOptions` (`src/bin/installer/config-prompt.ts`)**: extracted the Semantic Search question block (embeddings toggle, model selection, engine selection, and per-engine follow-ups for turboquant/turbovec/typesense/qdrant) into a standalone `promptEmbeddings()` helper.
  - **Core install**: previously skipped embeddings entirely (`enableEmbeddings` left unset) — now prompts the user with the same Semantic Search question set as Custom.
  - **Full install**: previously hardcoded `enableEmbeddings: true`, `embeddingModel: DEFAULT_EMBEDDING_MODEL`, `embeddingDim: 768` with no engine choice — now prompts the user instead of silently defaulting.
  - **Profile install**: previously applied the profile's embedding settings with no way to override — now prompts the user after the profile patch is applied, so profile defaults can be overridden.
  - **Custom install**: unchanged behavior, now sourced from the shared helper instead of inline code.
  - New `EmbeddingPatch` type narrows `promptEmbeddings()`'s return shape to just the embedding-related `ConfigPatch` fields.

## [0.28.0] - 2026-07-01: Code health tools, branch tracking, dev-ops CLIs, interactive help + full test suite

### Added

- **`kirograph_health`** (`enableComplexity`): composite 0–10000 health score built from four 0–2500 sub-scores — `complexity_score` (% functions with CC ≤ 10), `dead_code_score` (% nodes with at least one edge), `coupling_score` (avg fan-in bands), and `circular_score` (circular-dep count bands). Prints a grade label (Excellent / Good / Fair / Poor / Critical) and per-component breakdown.

- **`kirograph_dsm`** (`enableComplexity`): Design Structure Matrix — groups nodes by top-level directory, builds an N×N dependency-count matrix, and surfaces the top 5 heaviest inter-module couplings. Useful for identifying structural coupling before a major refactor.

- **`kirograph_test_risk`** (`enableComplexity`): ranks functions by `CC × fan_in` — the most complex code that is also called from many places; highest-priority targets for test coverage. Returns name, cyclomatic complexity, caller count, and risk score.

- **`kirograph_test_coverage`** (`enableGitContext`): auto-discovers lcov.info (root, coverage/, .nyc_output/) and Istanbul coverage-final.json; parses both formats; returns per-file coverage % sorted ascending plus an overall project coverage at the top. Works with Jest, Vitest, NYC, c8, and any lcov-emitting test runner.

- **`kirograph_branch_list`** (`enableBranch`): lists all branches tracked in `.kirograph/branch-<name>.db` files, including file size and last-sync time.

- **`kirograph_branch_diff`** (`enableBranch`): opens two branch DBs and produces a structured diff of the node sets — nodes only in branch A, only in branch B, and changed (present in both but signature differs).

- **`kirograph_branch_search`** (`enableBranch`): runs a LIKE query against a branch DB's `name`/`qualified_name` columns without touching the current index.

- **`bench` CLI command**: inline benchmark against the current project (no repo cloning). Runs representative context/search queries and compares query time to a naive file-size baseline. Useful for profiling index quality after large refactors.

- **`branch` CLI subcommand tree**: `kirograph branch list` / `add <name>` / `remove <name>` / `gc` (remove branches whose DB has no matching git branch) / `diff <A> <B>` / `search <branch> <query>`. `add` copies the current main DB — no re-index required.

- **`monitor` CLI command**: tails `.kirograph/mcp-calls.jsonl` in real-time using `fs.watch`; parses each JSONL entry and streams tool name + elapsed time to the terminal. `--lines` sets initial tail length.

- **`upgrade` CLI command**: detects the active package manager (npm / bun / pnpm) and runs the appropriate update command. `--dry-run` prints the command without executing.

- **`cost` CLI command**: parses Claude Code session JSONL transcripts (`~/.config/claude-code/sessions/`) and counts `kirograph_*` `tool_use` blocks by category. `--last N` limits to the N most recent sessions; `--category` filters to a specific tool group.

- **`health`, `dsm`, `test-risk`, `test-coverage` CLI commands**: thin `runTool()` wrappers matching the MCP tool signatures, for use outside an IDE.

- **`src/core/branch-manager.ts`** (new module): `sanitizeBranchName`, `branchDbPath`, `listTrackedBranches`, `getCurrentGitBranch`, `addBranch` (copies main DB), `removeBranch`, `gcBranches`. Branch DBs live at `.kirograph/branch-<sanitized-name>.db`.

- **`src/mcp/handlers/branch.ts`** (new handler): `handleBranch()` routes `branch_list` / `branch_diff` / `branch_search` using the branch-manager and dynamic sqlite3 import for cross-DB queries.

- **`enableBranch` feature flag**: new flag gating the three branch MCP tools. Added to `FEATURE_TOOL_SETS`, `handler.ts` routing, `tools.ts` definitions, `docs.html` token-budget table, and README.

### Changed

- **Tool count: 119 → 126** — `enableComplexity` grows from 2 to 5 tools; `enableGitContext` grows from 6 to 7; new `enableBranch` group adds 3.

- **`FEATURE_TOOL_SETS` in `tool-names.ts`**:
  - `enableComplexity`: `['kirograph_complexity', 'kirograph_simplify_scan']` → `['kirograph_complexity', 'kirograph_simplify_scan', 'kirograph_health', 'kirograph_dsm', 'kirograph_test_risk']`
  - `enableGitContext`: added `'kirograph_test_coverage'`
  - `enableBranch`: new entry `['kirograph_branch_list', 'kirograph_branch_diff', 'kirograph_branch_search']`

- **`ToolDefinition` interface in `tools.ts`**: `description` made optional; `items?: unknown` and `properties?: unknown` added to the schema property union. This fixes 93 pre-existing TypeScript errors that existed on `HEAD` before this session.

- **Token budget table** (docs.html, README.md): updated to 126 tools / ~6,240 tok total; added `enableBranch` row (3 tools / ~300 tok).

- **steering.ts — major overhaul**:
  - Added destructuring for `enableComplexity`, `enableEditPrimitives`, `enableBranch` (previously missing from `buildSteeringContent`).
  - Added 19 new guide rows across 4 feature groups (complexity: 4 rows, gitContext: 5 rows, editPrimitives: 3 rows, branch: 3 rows).
  - Added 4 new conditional tool-reference sections: Complexity, Git Context, Edit Primitives, Branch.
  - Added 5 new workflow entries: code quality audit, pre-commit checklist, PR description, safe atomic edit, cross-branch investigation.
  - Introduced `hasRichFeatures = enableNavigation || enableCodeHealth || trackCallSites` guard — the four workflow files (review, debug, onboard, refactor) are now written only when at least one rich-feature flag is on, preventing broken references in Core-only installs.
  - Added destructuring + `hasRichFeatures` guard to `writeWorkflowSteering()`.
  - `kirograph-refactor.md`: added `kirograph_edit_patch` + `kirograph_edit_multi` guidance when `enableEditPrimitives`.
  - Two new conditional workflow files:
    - `kirograph-git-context.md` (when `enableGitContext`): diff_context → test_map → commit_context → pr_context → test_coverage workflow.
    - `kirograph-complexity.md` (when `enableComplexity`): health → complexity → test_risk → dsm → simplify_scan workflow.
  - `kirograph-review.md`: Step 2 uses `kirograph_diff_context(staged: true)` when `enableGitContext`; callers heuristic replaced with `kirograph_test_map`; added `kirograph_test_risk` step when `enableComplexity`.
  - `kirograph-debug.md`: Step 3 inserts `kirograph_diff_context()` when `enableGitContext` (replaces the manual diff snapshot approach); added tip noting diff_context as fastest regression spotter.
  - `kirograph-architecture.md`: added `kirograph_dsm()` and `kirograph_health()` steps when `enableComplexity`; expanded interpretation section.
  - `kirograph-security.md`: added Step 5b (`kirograph_live_search` for eval/SQL injection patterns when `enablePatterns`) and Step 5c (`kirograph_test_risk` for auth/payment/session code when `enableComplexity`); added interpretation table row for pattern matches.

- **`kirograph help` — interactive TUI overhaul**: the help command now enters an alternate screen buffer (`\x1b[?1049h`) so navigation never scrolls the terminal. Groups expanded from 7 to 16 (Search, Insights, Code Health, Analysis, Git, Architecture, Edit, Branch, Memory, Agent, Docs, Data, Wiki, Security, Watchmen, Dev). Arrow keys navigate commands within a group; left/right (or `[`/`]`) switch groups; Enter prints the selected command; `q` exits. In interactive mode only the highlighted command's options are shown — examples are reserved for the static `--help` output.

- **Integration test suite (`test/`)**: 9 new shell test scripts covering all commands not previously tested:
  - `test/graph/` — `callers`, `callees`, `impact`, `circular-deps`, `snapshot save/list/diff`
  - `test/insights/` — `annotations`, `dependency-depth`, `distribution`, `doc-coverage`, `gini`, `god-class`, `inheritance-depth`, `largest`, `module-api`, `rank`, `recursion`, `rename-preview`, `type-hierarchy`, `unused-imports`
  - `test/health/` — `complexity`, `simplify-scan`, `health`, `dsm`, `test-risk`, `test-map`, `doctor`, `session start/end`
  - `test/architecture/` — `architecture`, `coupling` (all sort orders), `package`, `manifest`
  - `test/git/` — `diff-context`, `diff-context --staged`, `commit-context`, `pr-context` (text + json), `changelog`
  - `test/edit/` — `str-replace`, `multi-replace`, `insert-at` (anchor + line), `ast-rewrite` (skipped if ast-grep absent)
  - `test/branch/` — `branch list/add/remove/gc/diff/search`
  - `test/security/` — full security CLI suite (18 command groups) + all 13 ecosystem parsers verified via SQLite; merges the previous `sec/` and `security-cli/` suites
  - `test/agent/` — `caveman` (all modes), `compression` (all levels), `bench`, `cost`

- **Test suite reorganisation**: all test folders moved from `scripts/<name>/` to `test/<name>/`. `package.json` gains a `test:<name>` script for each of the 16 suites and a `test:integration` script that builds once then runs all 16 suites sequentially with `--no-build` (watchmen uses `--skip-llm`).

- **MCP test suite — 16 `mcp.sh` scripts, 99 tools, 478 assertions**: every feature group now has a companion `test/<group>/mcp.sh` that exercises all MCP tools in that group over a real indexed mock. Combined they form `npm run test:integration:mcp`, which chains all 16 scripts with `--no-build` and passes group-specific flags (`--skip-llm` for watchmen/wiki, `--skip-native` for turbovec). Coverage breakdown:
  - `agent/mcp.sh` — `kirograph_read_file`, `kirograph_exec`, `kirograph_token_budget`, `kirograph_gain`, `kirograph_reset_gain` (5 tools)
  - `architecture/mcp.sh` — `kirograph_architecture`, `kirograph_coupling`, `kirograph_package`, `kirograph_manifest` (4 tools)
  - `branch/mcp.sh` — `kirograph_branch_list`, `kirograph_branch_diff`, `kirograph_branch_search` (3 tools)
  - `data/mcp.sh` — `kirograph_data_list`, `kirograph_data_describe`, `kirograph_data_sample`, `kirograph_data_query`, `kirograph_data_stats`, `kirograph_data_distributions`, `kirograph_data_correlations`, `kirograph_data_pivot`, `kirograph_data_drift`, `kirograph_data_history` (10 tools)
  - `edit/mcp.sh` — `kirograph_str_replace`, `kirograph_multi_replace`, `kirograph_insert_at`, `kirograph_edit_patch`, `kirograph_edit_multi` (5 tools)
  - `git/mcp.sh` — `kirograph_diff_context`, `kirograph_commit_context`, `kirograph_pr_context`, `kirograph_changelog` (4 tools)
  - `graph/mcp.sh` — `kirograph_search`, `kirograph_context`, `kirograph_node`, `kirograph_callers`, `kirograph_callees`, `kirograph_affected` (6 tools)
  - `health/mcp.sh` — `kirograph_complexity`, `kirograph_health`, `kirograph_dsm`, `kirograph_test_risk`, `kirograph_simplify_scan` (5 tools)
  - `insights/mcp.sh` — `kirograph_annotations`, `kirograph_dependency_depth`, `kirograph_distribution`, `kirograph_doc_coverage`, `kirograph_gini`, `kirograph_god_class`, `kirograph_inheritance_depth`, `kirograph_largest`, `kirograph_module_api`, `kirograph_rank`, `kirograph_recursion`, `kirograph_rename_preview`, `kirograph_type_hierarchy`, `kirograph_unused_imports` (14 tools)
  - `mem/mcp.sh` — all 16 memory tools: `kirograph_mem_status`, `kirograph_mem_store`, `kirograph_mem_search`, `kirograph_mem_timeline`, `kirograph_mem_review`, `kirograph_mem_mark_reviewed`, `kirograph_mem_capture`, `kirograph_mem_save_prompt`, `kirograph_mem_suggest_topic_key`, `kirograph_mem_compare`, `kirograph_mem_judge`, `kirograph_mem_conflicts_scan`, `kirograph_mem_conflicts_list`, `kirograph_mem_conflicts_ignore`, `kirograph_mem_lint`, `kirograph_mem_prune`
  - `patterns/mcp.sh` — `kirograph_live_search`, `kirograph_ast_query`, `kirograph_pattern_match` (3 tools)
  - `security/mcp.sh` — 16 security tools across attack surface, vulns, sbom, secrets, dep-confusion, supply chain, vex, remediation, and CI report
  - `turboquant/mcp.sh` — real embedding pipeline with `nomic-embed-text-v1.5`, verifies `turboquant.bin` + `turboquant-stats.json`, `kirograph_status` engine label, and semantic search (3 MCP tools, full pipeline assertion)
  - `turbovec/mcp.sh` — real embedding pipeline with napi-rs Rust addon, verifies `turbovec.tvim` + `.tvim.ids`, engine label, semantic search; auto-compiles from Rust if addon not present (3 MCP tools, full pipeline assertion)
  - `watchmen/mcp.sh` — `kirograph_watchmen_status`, `kirograph_watchmen_synthesize` (skipped), `kirograph_watchmen_reset` (3 tools)
  - `wiki/mcp.sh` — `kirograph_wiki_init`, `kirograph_wiki_reindex`, `kirograph_wiki_status`, `kirograph_wiki_synthesize` (skipped), `kirograph_wiki_search`, `kirograph_wiki_page`, `kirograph_wiki_update`, `kirograph_wiki_delete`, `kirograph_wiki_apply_diff`, `kirograph_wiki_snapshot` (10 tools)

- **`run_mcp()` bash helper pattern**: all 16 `mcp.sh` scripts use a shared inline helper that avoids `set -e` silent exits on non-zero MCP responses: `run_mcp() { local a; a="${2:-}"; [ -z "$a" ] && a="{}"; if OUT=$($MCP_BIN "$TEST_DIR" "$1" "$a" 2>&1); then EXIT=0; else EXIT=$?; fi; }`. The `if OUT=$(...); then` form is the only pattern that correctly captures both `$OUT` and `$EXIT` under `set -euo pipefail` — the previous `OUT=$(cmd); EXIT=$?` pattern caused silent script death because `set -e` fires on the assignment.

- **`test/mcp-call.js`**: shared Node.js MCP client helper that speaks JSON-RPC 2.0 over stdio with a 30 s timeout. Sends `initialize` then `tools/call`, exits 0 on success, 1 when `isError: true`, 2 on protocol error or timeout.

### Fixed

- **`edges.kind` vs `edges.type` in `src/mcp/handlers/complexity.ts`**: three SQL queries used `WHERE type='calls'` / `WHERE type='circular_dep'` / `e.type = 'calls'`, but the DB schema uses `kind` for edge type. Fixed in `kirograph_health` (avg fan-in subquery and circular-dep count) and `kirograph_test_risk` (LEFT JOIN filter). Discovered by running the `health/mcp.sh` test suite.

- **CJS dynamic import wrapping in `src/mcp/handlers/branch.ts`**: `const { Database } = await import('node-sqlite3-wasm') as any` gives `undefined` because `node-sqlite3-wasm` is a CJS module — dynamic import in an ESM context wraps its exports under `.default`. Fixed to `((await import('node-sqlite3-wasm')) as any).default` in both `kirograph_branch_diff` and `kirograph_branch_search`. Discovered by running `branch/mcp.sh`.

- **`kirograph_mem_compare` crashes with "Unsupported type for binding: undefined"**: the handler passed `args.observationA` / `args.observationB` / `args.relation` directly to SQLite without checking they were present, causing a native crash on partial calls. Added a guard at the top of the `case` block. Discovered by `mem/mcp.sh`.

- **`kirograph read` blocks when `enableEmbeddings: true`**: `KiroGraph.open()` always called `vectors.initialize()`, which loads the 250 MB transformer model even for read-only file operations. Added `opts?: { skipVectors?: boolean }` to `KiroGraph.open()` and set `skipVectors: true` in `src/bin/commands/read.ts`. The `read` command uses the graph solely for DB lookups (symbol names, types for signatures mode) and never needs the embedding pipeline. Command time: ~30–60 s → ~0.2 s.

- **`test/turboquant/mcp.sh` and `test/turbovec/mcp.sh` — real embedding integration tests**: both suites previously indexed with `enableEmbeddings: true` but never verified the embedding pipeline ran. Rewritten to use a richer mock (8 TypeScript files, ~45 embeddable nodes across services/models/utils), invoke the actual `nomic-embed-text-v1.5` transformer, and assert: index binary exists on disk with non-zero size (`turboquant.bin` / `turbovec.tvim` + `.tvim.ids`), `turboquant-stats.json` has `count > 0`, `kirograph_status` reports the engine name + entry count with no fallback string, and `kirograph_search` returns semantically relevant results for auth/payment/notification queries. The `vectors` SQLite table is not used by either engine (TurboQuant writes a binary blob; TurboVec writes `.tvim`); checks against it were removed.

- **`test/turboquant/test.sh` and `test/turbovec/test.sh` — stale mock references**: both CLI test scripts referenced `src/embedder.ts` and `src/vector-store.ts` (symbols `VectorStore`, `Embedder`) which no longer exist in the committed mock. Updated to use `src/services/AuthService.ts`, `src/models/User.ts`, symbols `AuthService` / `PaymentService` / `login`, and the context query `"user authentication login"`. `kirograph_status` calls in these tests also gained `enableNavigation: true` in the config (the tool is gated by that flag).

---

- **`kirograph read` blocks when `enableEmbeddings: true`**: `KiroGraph.open()` always called `vectors.initialize()`, which loads the 250 MB transformer model even for read-only file operations. Added `opts?: { skipVectors?: boolean }` to `KiroGraph.open()` and set `skipVectors: true` in `src/bin/commands/read.ts`. The `read` command uses the graph solely for DB lookups (symbol names, types for signatures mode) and never needs the embedding pipeline. Command time: ~30–60 s → ~0.2 s.

- **`test/turboquant/mcp.sh` and `test/turbovec/mcp.sh` — real embedding integration tests**: both suites previously indexed with `enableEmbeddings: true` but never verified the embedding pipeline ran. Rewritten to use a richer mock (8 TypeScript files, ~45 embeddable nodes across services/models/utils), invoke the actual `nomic-embed-text-v1.5` transformer, and assert: index binary exists on disk with non-zero size (`turboquant.bin` / `turbovec.tvim` + `.tvim.ids`), `turboquant-stats.json` has `count > 0`, `kirograph_status` reports the engine name + entry count with no fallback string, and `kirograph_search` returns semantically relevant results for auth/payment/notification queries. The `vectors` SQLite table is not used by either engine (TurboQuant writes a binary blob; TurboVec writes `.tvim`); checks against it were removed.

- **`test/turboquant/test.sh` and `test/turbovec/test.sh` — stale mock references**: both CLI test scripts referenced `src/embedder.ts` and `src/vector-store.ts` (symbols `VectorStore`, `Embedder`) which no longer exist in the committed mock. Updated to use `src/services/AuthService.ts`, `src/models/User.ts`, symbols `AuthService` / `PaymentService` / `login`, and the context query `"user authentication login"`. `kirograph_status` calls in these tests also gained `enableNavigation: true` in the config (the tool is gated by that flag).

---

## [0.27.2] - 2026-06-19: Headroom-inspired compression tooling + installer refactor + CLI/MCP parity

### Added

- **`kirograph_retrieve` (CCR — Cached Content Retrieval)**: new MCP tool that exposes the existing session-scoped `FileReadCache`. When `kirograph_read` returns a `[cached: file unchanged]` marker, call `kirograph_retrieve(path)` to get the full content back without a redundant filesystem read. The cache already held it — this surfaces the retrieval path. Gated by `enableAgentUtils`.

- **`kirograph_compress`**: new on-demand MCP tool for compressing arbitrary text before it reaches the model. Routes to two engines based on whether `command` is provided:
  - *With `command`*: rtk-style structural filters (git, npm, test, lint, docker, aws, github…) — pattern-matched to the command family, removes noise, deduplicates repeated lines.
  - *Without `command`*: caveman grammar — strips filler words, articles, hedging phrases, and (at `ultra`) standard abbreviations. Preserves code blocks, paths, URLs, and identifiers.
  - Unified `level` enum (`lite`/`normal`/`full`/`aggressive`/`ultra`) with internal mapping to each engine's native levels.
  - Reports savings inline: `[42% tokens saved | 1800→1044 | rtk:git:aggressive]`.
  - Gated by new `enableGeneralCompression` flag (see below).

- **`detail` parameter on `kirograph_context`**: controls code verbosity for entry points. `"full"` (default) returns complete source snippets as before. `"signatures"` returns only the signature and docstring fields (~70% fewer tokens). `"summary"` omits all code. Existing `includeCode` boolean is preserved for backwards compatibility.

- **`detail` parameter on `kirograph_node`**: replaces the boolean `includeCode` with a three-level enum. `"summary"` (default) returns name + location + qualified name. `"signatures"` adds signature and docstring. `"full"` adds complete source. `includeCode` still works but is deprecated.

- **`enableGeneralCompression` config flag**: new opt-in flag (default `false`) gating `kirograph_compress`. Installer asks about it right after the shell compression (`kirograph_exec`) question, with a description explaining the distinction between automatic background compression and explicit on-demand compression. When enabled, the steering file gains a full `## General-purpose compression` section covering both engines, level descriptions, when-to-use / when-not-to-use guidance, and the inline savings format.

- **`LateInstallOptions` interface** in `common.ts`: single options object carrying all installer flags (`cavemanMode`, `shellCompressionLevel`, `enableMemory`, `enableDocs`, `enableData`, `enableSecurity`, `enableArchitecture`, `enablePatterns`, `enableWatchmen`, `watchmenSynthesisMode`, `enableWiki`, `wikiSynthesisMode`, `wikiLocalModel`, `enableCodeHealth`, `enableAdvancedAnalysis`, `enableAgentUtils`, `enableGeneralCompression`, `trackCallSites`, `kiroHookFormat`).

- **17 new MCP tools** closing CLI/MCP parity gaps:

  - **Snapshot** (`enableCodeHealth`): `kirograph_snapshot_save` — saves a named graph snapshot; `kirograph_snapshot_list` — lists all saved snapshots with timestamps and symbol/edge counts.

  - **Wiki** (`enableWiki`): `kirograph_wiki_init` — creates `SCHEMA.md` and `MANIFEST.md` in `.kirograph/wiki/`; `kirograph_wiki_reindex` — rebuilds the SQLite index from `.kirograph/wiki/*.md`; `kirograph_wiki_status` — shows page count, source count, and oldest/newest page dates; `kirograph_wiki_synthesize` — runs local-model synthesis over the pending source queue (requires `wikiSynthesisMode: "local"`).

  - **Memory** (`enableMemory`): `kirograph_mem_prune` — removes observations older than a given duration (e.g. `"90d"`); `kirograph_mem_lint` — health check for stale links, model mismatch, and orphaned sessions, with optional `fix` to remove stale links; `kirograph_mem_conflicts_list` — lists pending conflict relations; `kirograph_mem_conflicts_ignore` — dismisses a pending relation by ID.

  - **Watchmen** (`enableWatchmen`): `kirograph_watchmen_status` — shows pending observation count, threshold, and target files; `kirograph_watchmen_synthesize` — runs local-model synthesis immediately (requires `watchmenSynthesisMode: "local"`); `kirograph_watchmen_reset` — stores a summary observation to reset the counter without running synthesis.

  - **Data** (`enableData`): `kirograph_data_drift` — detects schema drift (added/removed columns, type changes, row delta) between the last two index runs; `kirograph_data_history` — shows the history of schema snapshots for a dataset.

  - **Affected tests** (always-on core): `kirograph_affected` — finds test files affected by a set of changed source files by traversing the dependency graph.

- **5 new CLI commands** closing MCP-only gaps:
  - `kirograph callers <symbol>` — lists symbols that call a function.
  - `kirograph callees <symbol>` — lists symbols called by a function.
  - `kirograph impact <symbol>` — shows symbols that depend on a given symbol (impact radius).
  - `kirograph type-hierarchy <symbol>` — traverses base/derived types of a class or interface (`--direction up|down|both`).
  - `kirograph circular-deps` — finds circular dependency cycles in the codebase.

### Changed

- **`kirograph_read` cache hit marker is now prefix-stable**: the dynamic `[cached: unchanged since 5m ago] (3 reads)` string is replaced with the fixed `[cached: file unchanged — use kirograph_retrieve to get full content, or noCache:true to force re-read]`. Repeated reads of an unchanged file now produce identical output, enabling provider-side KV cache hits on the conversation context that includes it.

- **Memory age removed from `kirograph_context` output**: the `(5m ago)` timestamp previously appended to Related Memory observations is gone. Observation content is stable text; the dynamic age was the only thing preventing KV prefix cache hits on context responses. Age is still visible in `kirograph_mem_search` where it's actionable.

- **`kirograph_compress` moved from `enableAgentUtils` to `enableGeneralCompression`**: the tool is no longer bundled with the read/gain/budget utilities. It has its own flag and its own installer question with a dedicated description.

- **`TargetInstaller.installLate` now accepts `(projectRoot, opts: LateInstallOptions)`**: all 29 installer targets (kiro, claude, codex, cursor, windsurf, cline, antigravity, opencode, copilot, copilot-cli, junie, gemini-cli, continue, roo, warp, aider, trae, augment, kilo, amp, devin, replit, goose, openhands, tabnine, qwen, qoder, generic×6) migrated from the positional parameter signature to the options object. Adding a new flag in future costs two files (config.ts + instructions/steering), not 29.

- **`buildInstructionOpts` signature updated**: now accepts `(opts: LateInstallOptions, hasHooks?: boolean)` instead of 9 positional parameters. Maps all new flags through to `InstructionOptions`.

- **`InstructionOptions` extended** with `enableCodeHealth`, `enableAdvancedAnalysis`, `enableAgentUtils`, `enableGeneralCompression`, `trackCallSites`. These were previously kiro-only (steering file only); they now flow through `buildAgentInstructions` for all 29 targets.

- **Guide table rows in `buildAgentInstructions` properly gated**: rows that were previously always-on now respect feature flags:
  - `kirograph_callers` / `kirograph_callees` — gated by `trackCallSites`
  - `kirograph_dead_code` / `kirograph_circular_deps` / `kirograph_hotspots` / `kirograph_surprising` / `kirograph_diff` — gated by `enableCodeHealth`
  - `kirograph_type_hierarchy` — gated by `enableAdvancedAnalysis`
  - `kirograph_gain` / `kirograph_read` — gated by `enableAgentUtils`
  - `kirograph_compress` — gated by `enableGeneralCompression`

- **`enableWatchmen` added to `McpFeatureFlags`** and passed to `writeMcpConfigFinal` in `kiro.ts`: the three watchmen tools are now correctly included/excluded from the Kiro `autoApprove` list based on the flag. Previously `enableWatchmen` existed in the config and installer but was silently absent from the MCP feature-flag plumbing.

- **MCP tool list token optimization**: all 92 tool and parameter descriptions rewritten for brevity; `projectPath` inline descriptions stripped (parameter type already conveys the information). The tool list sent to the model on every MCP call dropped from ~12,863 to ~6,467 tokens — a **50% reduction** with no tools removed and no behavioral changes. Per-group cost with all flags on: core 8 tools ~472 tok, memory 16 tools ~746 tok, security 15 tools ~675 tok, data 10 tools ~519 tok, wiki 10 tools ~319 tok, docs 5 tools ~241 tok, code-health 7 tools ~309 tok, agent-utils 4 tools ~278 tok, advanced-analysis 4 tools ~210 tok, architecture 3 tools ~142 tok, watchmen 3 tools ~140 tok, patterns 3 tools ~93 tok, shell-exec 1 tool ~71 tok, compression 1 tool ~68 tok, call-sites 2 tools ~84 tok.

---

## [0.27.1]

### Added

- **`kirograph hook` command group**: manage a personal global hook library in `~/.kirograph/hooks/`.
  - `kirograph hook save [path]` — copy selected (or all with `--all`) workspace hooks from `.kiro/hooks/` to the global store; always overwrites existing entries with the same filename.
  - `kirograph hook import [path]` — copy global hooks into the workspace `.kiro/hooks/` directory.
  - `kirograph hook list` — list saved global hooks (shows hook name and description from the hook JSON).
  - `kirograph hook remove` — remove hooks from the global store; interactive menu defaults to `Select specific hooks`, with `All` and `Cancel` options; supports `--all` flag.
  - Interactive `save` / `import` / `remove` use arrow-key menus; summaries print hook display names only.
- **`kirograph install`** (Kiro target): when `~/.kirograph/hooks/` is non-empty, the interactive installer adds a **Hooks** section (after Agent Behavior, before Memory) asking whether to import global hooks (`None`, `All`, or `Select specific hooks`). The prompt runs on every interactive install; skipped with `--yes`. Selected hooks are copied after `installLate` so bundled KiroGraph hooks are written first. Use `kirograph hook import` for a standalone import outside install.

### Fixed

- **`kirograph hook list` / `import` / `remove`**: commands now recognize v2 hook files (`.json` format used by Kiro IDE 1.x) in addition to legacy `.kiro.hook` files. The name is read from `hooks[0].name` for v2 files and from the top-level `name` field for v1 files.

---


## [0.27.0] - 2026-06-18: Kiro IDE v1.0.0 hooks — version-aware installer

### Added

- **Kiro version prompt**: the installer now asks "Which version of Kiro IDE are you using?" as the very first question when targeting Kiro. Two options:
  - *Beta Version 0.x.x* — emits legacy `.kiro.hook` files (v1 format: `when`/`then`)
  - *Version 1.x.x* — emits `.json` hook files (v2 format: `trigger`/`action`)

- **v2 hook format support**: hooks are now generated in the Kiro IDE v1.0.0 schema (`{ "version": "v1", "hooks": [{ name, trigger, matcher?, action }] }`). Trigger mapping from v1: `agentStop` → `Stop`, `preToolUse` → `PreToolUse`. Action mapping: `runCommand` → `{ type: "command" }`, `askAgent` → `{ type: "agent" }`. The v1 `toolTypes: ["shell"]` becomes v2 `matcher: "execute_bash"`.

- **Format-exclusive generation**: only the selected format is written. The opposite format's files are cleaned up if they exist from a previous install.

- **`KiroHookFormat` type** exported from `src/bin/installer/hooks.ts` (`'v1-legacy' | 'v2'`).

### Changed

- **`writeHooks` accepts `kiroHookFormat`**: all hook definitions are stored as dual `HookDef` objects carrying both `v1` and `v2` payloads; `writeHookForFormat` emits only the correct one.

- **`TargetInstaller` interface** extended with optional `kiroHookFormat` parameter on `installEarly` and `installLate`.

- **Legacy `.kiro.hook` files removed from repo**: workspace now contains only the v2 `.json` hooks.

- **`uninit` cleanup list updated**: covers both `.json` and `.kiro.hook` filenames for all hook IDs.

### Fixed

- **Hooks inactive in new Kiro IDE**: v1 `.kiro.hook` files were silently ignored by Kiro IDE 1.x. The new format is now correctly recognized.

---

## [0.26.0] - 2026-06-17: Installer overhaul — real feature flags, minimal defaults

### Added

- **Real MCP feature flags**: tools are now absent from `tools/list` and `tools/call` entirely when their feature is disabled — not just unapproved. `FEATURE_TOOL_SETS` maps each config flag to the tool names it gates. `setEnabledTools()` is computed once at init and cached.

- **New installer tool groups**: three new optional groups added to the install wizard, each defaulting to **no**:
  - *Code health* (`enableCodeHealth`): `kirograph_hotspots`, `kirograph_surprising`, `kirograph_diff`, `kirograph_dead_code`, `kirograph_circular_deps`
  - *Advanced analysis* (`enableAdvancedAnalysis`): `kirograph_type_hierarchy`, `kirograph_flows`, `kirograph_communities`, `kirograph_refactor` — offered only when Architecture is enabled
  - *Agent utilities* (`enableAgentUtils`): `kirograph_read`, `kirograph_gain`, `kirograph_budget`

- **`kirograph_exec` gated by shell compression**: tool is absent when `shellCompressionLevel` is `off`. `enableShellExec` is a derived field computed from `shellCompressionLevel !== 'off'` — never stored in config.

- **`kirograph_callers` / `kirograph_callees` gated by `trackCallSites`**: call-site graph tools only appear when the feature is enabled.

- **Atomic mcp.json write**: `writeMcpConfigFinal` overwrites the MCP entry with the correct `autoApprove` list in one operation from `installKiroLate`, eliminating the intermediate "all tools" state that Kiro detected on reconnect or reinstall.

- **`--path` in mcp.json args**: written at install time so the server always loads the correct project config regardless of working directory.

- **Eager config loading**: `start()` calls `tryInit()` before the transport starts, preventing the race where `tools/list` arrives before `initialize`.

### Changed

- **All toggle prompts default to no**: every installer question now shows `no` first (index 0) and `yes` second — activation is a deliberate choice.

- **`extractDocstrings` defaults to `false`** (was `true`).

- **`trackCallSites` defaults to `false`** (was `true`).

- **"Install KiroGraph for Kiro?" confirmation removed**: the target was already chosen in the preceding prompt; the redundant confirmation step is gone.

- **Steering file is now fully dynamic**: `buildSteeringContent` builds the quick decision guide rows, tool reference sections, workflows, and workflow steering file table conditionally based on enabled features. Disabled tools are absent — not mentioned at all.

- **Workflow steering files conditionalized**: `kirograph-review.md`, `kirograph-debug.md`, `kirograph-onboard.md`, `kirograph-refactor.md`, and `kirograph-architecture.md` now only include steps and tips for tools that are actually enabled. Step numbering adjusts automatically.

- **Security workflow table row** only appears in the steering file when `enableSecurity` is true.

### Fixed

- **Reconnect bug**: clicking Reconnect in Kiro IDE no longer jumps from 7 to 74 tools. Root causes fixed: wrong cwd (solved by `--path` arg), async race (solved by eager init), and intermediate mcp.json state (solved by atomic write).

- **Reinstall bug**: uninstall + reinstall now shows the correct tool count immediately without requiring a reconnect.

- **`enableShellExec` unknown config warning**: field added to `KNOWN_FIELDS` as a legacy alias; removed from `.kirograph/config.json` where it was incorrectly persisted as a stored value.

---


## [0.25.0] - 2026-06-15: Wiki — LLM-maintained structured knowledge base

### Added

- **Wiki module** (`enableWiki: true`): Karpathy-style LLM wiki that compounds knowledge across sessions. Knowledge flows through three ops: **ingest** (build a structured prompt for the LLM from source text), **apply-diff** (write the LLM-generated `WIKI_DIFF` to SQLite + markdown files), and **lint** (health check for broken links, orphan pages, contradictions).

- **6 new MCP tools**:
  - `kirograph_wiki_ingest` — build an ingest prompt (SCHEMA + MANIFEST + source) for the active LLM; returns the prompt string for the agent to process
  - `kirograph_wiki_apply_diff` — apply a `WIKI_DIFF_START ... WIKI_DIFF_END` block; supports `create`, `upsert`, `append` actions; reports pending conflicts
  - `kirograph_wiki_search` — FTS5 full-text search over wiki pages with BM25 ranking
  - `kirograph_wiki_page` — retrieve the full markdown content of a page by slug
  - `kirograph_wiki_list` — list all pages with slug, title, source count, and last-updated timestamp
  - `kirograph_wiki_lint` — detect broken `[[slug]]` links, orphan pages, stale sources, and contradiction signals

- **`kirograph wiki` CLI subcommand**: `init`, `ingest`, `apply-diff`, `search`, `page`, `list`, `lint`, `reindex`, `status`

- **WIKI_DIFF format**: block-delimited `WIKI_DIFF_START / WIKI_DIFF_END` with a JSON header per entry and markdown content. Deterministic parser; `WIKI_DIFF_CONFLICTS` blocks for contradiction reporting. Designed so the agent reviews diffs before they are applied (two-tool pattern).

- **Two synthesis modes** (`wikiSynthesisMode`):
  - `agent` (default): the active LLM generates diffs via the `askAgent` hook
  - `local`: same HuggingFace/ONNX infra as Watchmen — zero API cost, no data leaves the machine

- **Conflict resolution** (`wikiAutoResolveConflicts: true`): conflicting sections auto-resolved by source date when opt-in; otherwise conflicts are surfaced as pending items for manual review.

- **Context enrichment**: `kirograph_context` auto-includes wiki pages above the score threshold (`wikiContextThreshold: 0.4`, limit `wikiContextLimit: 3`).

- **Installer integration**: `kirograph install` prompts for `enableWiki` and `wikiSynthesisMode`. Writes two Kiro hooks (`kirograph-wiki-ingest.kiro.hook`, `kirograph-wiki-lint.kiro.hook`) and a steering skill file `kirograph-wiki-workflow.md` with the 8-step ingest workflow.

- **Wiki section in `kirograph.md` steering** (when `enableWiki: true`): explains available tools, the two-tool ingest flow, and when to consult vs update the wiki.

- **New config keys**: `enableWiki`, `wikiSynthesisMode`, `wikiLocalModel`, `wikiSources`, `wikiAutoResolveConflicts`, `wikiLintFrequency`, `wikiContextLimit`, `wikiContextThreshold`

- **`applyWikiSchema()`** on `KiroGraphDatabase`: initializes `wiki_pages` table and `wiki_fts` virtual table (FTS5) with INSERT/UPDATE/DELETE triggers. Safe to call multiple times.

- **`scripts/wiki/test.sh`**: end-to-end test covering WikiDatabase API, parseWikiDiff, applyDiff (create + upsert), getIngestPrompt structure, lint (broken_link detection), and CLI subcommands.

---

## [0.24.0] - 2026-06-15: KiroGraph-Mem — Conflict Detection + Engram Feature Parity

Inspired by [Engram](https://github.com/Gentleman-Programming/engram) by Gentleman-Programming — persistent memory MCP server in Go.

### Added

- **`topic_key` on observations**: stable semantic key for an observation (e.g. `"architecture/auth-model"`). Pass as `topicKey` in `kirograph_mem_store`. `kirograph_mem_compare` and `kirograph_mem_judge` resolve both IDs and topic keys.

- **`review_after` on observations**: schedule an observation for re-evaluation at a future timestamp. Appears in `kirograph_mem_review` once overdue.

- **`kirograph_mem_review`** / `kirograph mem review`: list observations past their `review_after` date — stale facts the agent should re-evaluate, update, or supersede. Reports days overdue.

- **`kirograph_mem_mark_reviewed`** / `kirograph mem mark-reviewed <id>`: clear an observation's `review_after` date, removing it from the review queue.

- **Conflict detection — `mem_relations` table**: typed relations between pairs of observations. Relation types: `supersedes`, `conflicts_with`, `compatible`, `scoped`, `related`, `not_conflict`. Each carries `confidence` (0–1), optional `reason` and `evidence`, and a `judgment_status` (`pending` | `judged` | `ignored`).

- **`kirograph_mem_compare`** / `kirograph mem conflicts compare <a> <b>`: establish a relation between two observations. Accepts IDs or `topic_key` values. Creates a `pending` relation for review.

- **`kirograph_mem_judge`** / `kirograph mem conflicts judge <relationId>`: finalize a pending relation — confirm, revise, or dismiss.

- **`kirograph_mem_conflicts_scan`** / `kirograph mem conflicts scan`: FTS-based scan of recent observations for potential conflicts. Returns candidate pairs for agent review.

- **`kirograph mem conflicts list`**: list pending relations.

- **`kirograph mem conflicts ignore <relationId>`**: mark a relation as irrelevant.

- **Relation annotations on search**: `kirograph_mem_search` results now include active relation annotations inline (e.g. `⚡ conflicts_with`, `↩ supersedes`). Relations batch-fetched in a single query.

- **`kirograph_mem_capture`** / `kirograph mem capture`: passive learning extraction. Pass a freeform text block with `## Key Learnings`, `## Observations`, `## Decisions`, or `## Key Changes` sections — each bullet saved as a typed observation. Pure structural parser, no LLM.

- **`kirograph_mem_save_prompt`** / `kirograph mem save-prompt`: save the current user prompt to session memory for context reconstruction.

- **`kirograph_mem_suggest_topic_key`** / `kirograph mem suggest-topic-key`: deterministic slug generation — returns `"kind/slugified-title"` for use as a stable `topic_key`.

- **`kirograph_mem_status`** now reports `relations` count and `pendingConflicts` count.

- **Structured session summary**: `kirograph_mem_store` with `kind: 'summary'` and `## Goal / ## Key Changes / ## Decisions / ## Unresolved` sections auto-extracts `## Decisions` items as `kind: 'decision'` observations.

### Changed

- `kirograph_mem_store` / `kirograph mem store`: new optional params `topicKey` and `reviewAfter`.
- `ScoredObservation` type: new optional `relations: MemRelation[]` field.
- `MemStats` type: new `relations` and `pendingConflicts` fields.
- Schema migration: `topic_key`, `review_after` added to `mem_observations` via non-destructive `ALTER TABLE` (safe for existing databases).

---

## [0.23.0] - 2026-06-12: TurboVec — Rust/SIMD vector engine via napi-rs

### Added

- **TurboVec semantic engine** (`"semanticEngine": "turbovec"`): 9th vector search engine — a napi-rs native addon wrapping [turbovec](https://github.com/RyanCodrai/turbovec) by Ryan Codrai. Same TurboQuant compression algorithm as `turboquant-js`, implemented in Rust with **SIMD-accelerated search** (NEON on ARM64, AVX-512BW on x86-64). String IDs from KiroGraph are mapped to `u64` via FNV-1a hashing with a JSON sidecar (`.tvim.ids`) for round-trip persistence. Index file format: `.kirograph/turbovec.tvim`. On macOS, turbovec links the Accelerate framework (always available); on Linux, `libopenblas`; on Windows, pure-Rust matrixmultiply fallback (no extra deps).

- **`turbovecBits` config field** (number, default `4`, valid: `2`, `3`, `4`): bits per coordinate. Tighter range than turboquant (which accepts 1–8) because turbovec's Rust codepaths are validated for 2–4 only. Changing this requires `kirograph index --force`.

- **`turbovecMemDocs` config field** (boolean, default `false`): reserved for applying the TurboVec ANN index to memory observations and doc sections (mirrors `turboquantMemDocs`).

- **`native/turbovec-node/`**: napi-rs Rust crate that compiles to a platform-specific `.node` binary. Build once with `cd native/turbovec-node && npm install && npm run build`. Requires Rust toolchain (`rustup`). Falls back silently to `cosine` if the addon is not built.

- **`npm run test:turbovec`**: end-to-end test script in `scripts/turbovec/`. Covers Rust build detection, config + index + status + query + export + memory workflow, `validateConfig` turbovecBits validation, and a 14-step unit test of `TurboVecIndex` (construct → upsert → search → upsert-update → prepare → remove → save → load → round-trip → close, plus invalid-dim and invalid-bitwidth error checks). Flags: `--skip-unit`, `--no-build`, `--skip-native`.

- **Installer**: when `turbovec` is selected as the engine, `kirograph install` checks for an existing `.node` binary, verifies the Rust toolchain, and runs `npm install && npm run build` inside `native/turbovec-node`. Falls back with clear instructions if `rustc` is not found.

## [0.22.0] - 2026-06-10: PDF support for the data module

### Added

- **PDF indexing** (`enableData: true`): `.pdf` files are now indexed by the data module via [`@firecrawl/pdf-inspector`](https://github.com/firecrawl/pdf-inspector) (optional dep, pure Rust, no OCR, no network). Each page becomes one row with columns `page`, `content`, `needs_ocr`, `has_tables`, `has_columns`. Text-based PDFs process in under 200ms locally.
- **Mixed/scanned PDF handling**: text pages index normally; scanned pages are flagged with `needs_ocr = true` and surfaced in `kirograph data quality`.
- **Encoding issue detection**: `kirograph data quality` warns when `hasEncodingIssues` is set on a PDF dataset (garbled font encodings that may require OCR pre-processing).
- **`kirograph data classify <file>`**: new subcommand — fast (~10–50ms) PDF classification without full indexing. Reports type (`TextBased`/`Scanned`/`Mixed`/`ImageBased`), confidence, page count, and which pages need OCR. Supports `--json`.
- **PDF code-reference detection**: `kirograph data lint` / linker now detects `readFileSync`, `createReadStream`, `open`, `pdfplumber.open`, `fitz.open`, and `PdfReader` calls referencing `.pdf` paths.
- **`metadata_json` column on `data_datasets`**: stores PDF-specific metadata (type, confidence, title, encoding issues, complex layout) surfaced in `kirograph data describe`.
- **Platform support**: prebuilt binaries for linux-x64 and macOS ARM64. Other platforms degrade gracefully (`isAvailable() = false`, PDFs skipped with a lint warning).
- **Optional dep**: `npm install --save-optional @firecrawl/pdf-inspector`.

## [0.21.0] - 2026-06-09: TurboQuant embedding compression

### Added

- **TurboQuant semantic engine** (`"semanticEngine": "turboquant"`): 8th vector search engine powered by [turboquant-js](https://github.com/danilodevhub/turboquant-js) by Danilo Dev — a TypeScript implementation of [Google's TurboQuant algorithm](https://research.google/blog/turboquant-redefining-ai-efficiency-with-extreme-compression/). **Zero native dependencies** (pure TypeScript, works in CI, ARM, and restricted environments). **Compresses embeddings at index time**: each 768-dim `Float32Array` (3,072 bytes) is reduced to ~120 bytes via Walsh-Hadamard rotation + Lloyd-Max scalar quantization (~25× at the default 3 bits). 100K symbols: ~300 MB raw → ~12 MB compressed. No raw `Float32` values are written to disk or held in RAM when turboquant is active — the compressed ANN index (`.kirograph/turboquant.bin`) is the only artifact. Loaded from binary in milliseconds on startup. Falls back silently to `cosine` if `turboquant-js` is not installed. Optional dep: `npm install turboquant-js`.

- **`turboquantMemDocs` config field** (boolean, default `false`): applies TurboQuant compression and ANN indexing to memory observations and doc section search. Replaces the O(n) linear cosine scan that loads all raw Float32 vectors from SQLite into RAM on every query. Serializes to `.kirograph/turboquant-mem.bin` and `.kirograph/turboquant-doc.bin`. Works independently of `semanticEngine`.

- **`turboquantBits` config field** (number, default `3`, range `1–8`): controls the compression/quality tradeoff. Changing this field requires `kirograph index --force`.

- **`kirograph status` compression stats**: when TurboQuant is active, shows compression ratio, bits per vector, raw → compressed size, and total RAM saved across code nodes, memory, and docs.

- **`kirograph gain` TurboQuant row**: shows total embeddings compressed and MB saved in the "By source" breakdown. Reads from `.kirograph/turboquant-stats.json` without loading the index.

- **Installer**: `turboquant` appears as the 2nd engine choice in `kirograph install` (after `cosine`, before `sqlite-vec`), with a clear note on zero native deps and compression. When `cosine` or `turboquant` is chosen, a follow-up prompt offers TurboQuant for memory and doc search (`turboquantMemDocs`).

## [0.20.0] - 2026-06-08: KiroGraph-Watchmen *(experimental)*

> ⚠️ **Experimental feature.** Output quality in local synthesis mode depends heavily on the model used and the hardware it runs on. Smaller or quantized models may produce incomplete briefs and lower-quality skill files. Use `watchmenSynthesisMode: 'agent'` for best results on Kiro.

### Added
- **KiroGraph-Watchmen** (`enableWatchmen: true`): opt-in **experimental** module that auto-synthesizes accumulated memory observations into workspace briefs and skill files. When the observation count since the last `kind: 'summary'` reaches `watchmenThreshold` (default: 5), `kirograph_mem_store` returns a `watchmenReady` signal with `targetFiles`, `skillTargetDir`, and synthesis instructions. Requires `enableMemory: true`. No background daemon.

- **Local model synthesis** (`watchmenSynthesisMode: 'local'`, default): synthesis runs entirely on-device via `@huggingface/transformers` (ONNX Runtime). No external API calls, no API key required. Model downloaded once to `~/.kirograph/models/` alongside the embedding model. Default: `onnx-community/gemma-4-E4B-it-ONNX`.
  - Download: ~3–4 GB one-time
  - RAM during inference: ~3–5 GB
  - Speed: 8–15 s on Apple Silicon (M1+, CoreML); 30–60 s on Intel CPU
  - Fires only at `agentStop` when threshold is reached — not a persistent process

- **Agent synthesis** (`watchmenSynthesisMode: 'agent'`): delegates synthesis to the active AI agent via `askAgent` hook (Kiro only). Consumes agent API tokens/credits. Higher quality output but requires Kiro.

- **Skill file generation**: when Kiro is detected (`.kiro/` present), Watchmen writes individual `inclusion: manual` steering files at `.kiro/steering/watchmen-<slug>.md` for each recurring procedure identified in the observations. Files from previous runs are automatically pruned when patterns change. Non-Kiro targets get a `## Recurring Procedures` section embedded in their brief file.

- **Per-tool output**: `.kiro/steering/kirograph-watchmen.md` (`inclusion: always`) for Kiro; `CLAUDE.md` for Claude Code; `AGENTS.md` for Codex/Copilot CLI/Devin/Goose/Warp/Roo/OpenHands/Replit/Junie; `GEMINI.md` for Gemini CLI; `CONVENTIONS.md` for Aider; `augment-guidelines.md` for Augment; `AGENTS.md` fallback for Cursor, Cline, Windsurf, and rules-based tools.

- **Hook**: `kirograph-watchmen.kiro.hook` written to `.kiro/hooks/` when `enableWatchmen: true`. Uses `runCommand: kirograph mem watchmen synthesize --quiet` in local mode (works for all tools); `askAgent` prompt in agent mode (Kiro only).

- **CLI commands**:
  - `kirograph mem watchmen status` — pending count, threshold, ready state, target files
  - `kirograph mem watchmen synthesize [--force] [--quiet]` — run local model synthesis immediately; `--force` bypasses threshold check; `--quiet` suppresses output for hook use
  - `kirograph mem watchmen reset` — store a `kind='summary'` observation to reset the counter

- **New config fields**: `enableWatchmen` (bool), `watchmenThreshold` (number, default 5), `watchmenSynthesisMode` (`'local'` | `'agent'`, default `'local'`), `watchmenLocalModel` (string, default `'onnx-community/gemma-4-E4B-it-ONNX'`).
- **`WatchmenReadyResult`** type exported from `kirograph/memory`: `{ id, watchmenReady, pendingCount, message, targetFiles, skillTargetDir? }`.
- **Installer**: after enabling memory, prompts for synthesis mode (local model with model picker, or active agent with token cost warning). `kirograph install --yes` skips all prompts using existing config.
- **`--yes` flag** on `kirograph install`: non-interactive mode — skips confirmation and index prompts, uses config on disk. Useful in scripts and CI.
- **`test-watchmen.sh`**: end-to-end test script in `test-watchmen/`. Covers install (`--yes`), index, threshold counter, `watchmenReady` signal, synthesis (brief + skill files), pruning, timeline, search, and manual reset. Flags: `--skip-llm`, `--no-build`.

## [0.19.1] - 2026-06-01: KiroGraph-Patterns (ast-grep integration)

### Added

- **KiroGraph-Patterns** (`enablePatterns: true`, opt-in): AST structural pattern matching via `@ast-grep/napi`. Adds a fourth search mode alongside FTS, graph traversal, and semantic vector search — finding code patterns that can't be expressed as symbol names.
  - **Index-time SAST upgrade**: during `kirograph index`, 10 bundled YAML rules run against every source file and store matches in `pattern_matches` SQLite table. `kirograph security flows` merges AST findings with existing SQL heuristics (additive, SQL heuristics always preserved).
  - **`kirograph_live_search` MCP tool**: dynamically registered in the MCP tool list *only* when `enablePatterns: true` AND `@ast-grep/napi` is installed — absent otherwise. Lets the AI agent search any ast-grep structural pattern across the indexed file list at query time without re-indexing.
  - **`kirograph pattern` CLI**: `kirograph pattern '<pattern>'` (live search), `--list` (browse library), `--library <id>` (run specific rule), `--lang`, `--format json`. Exit code 1 on findings for CI gates.
  - **10 bundled YAML rules**: SQL injection (JS/TS/Python ×3), dangerous eval/exec (JS/Python ×2), path traversal (JS/Python ×2), prototype pollution (JS), weak crypto MD5/SHA-1 (JS/Python ×2). All tagged with OWASP Top 10 (2021) category and fix hint.
  - **3 new config fields**: `enablePatterns` (default `false`), `patternLibraryPath` (custom rules directory, merged with bundled), `patternSeverityThreshold` (default `low`).
  - **Installer prompt**: "Precise SAST with ast-grep?" after the Security section — auto-installs `@ast-grep/napi` on yes, warns and continues on failure.
  - **`kirograph-patterns.md` workflow steering file** (`inclusion: manual`): step-by-step guide — browse rules, live search, run library rules, pattern syntax reference. Written only when `enablePatterns: true`. Activatable via `/kirograph-patterns` in Kiro IDE/CLI.
  - **Agent integration**: `kirograph_live_search` and `kirograph pattern` in steering decision guide (conditional on `enablePatterns`), CLI agent resources include `kirograph-patterns.md` when enabled, all 34 non-Kiro target agent instructions include a Pattern Search section when `enablePatterns: true`.

- **MCP tool parity**: `kirograph_pattern_coverage`, `kirograph_pattern_save_baseline`, `kirograph_pattern_diff` — full MCP equivalents of the CLI commands, usable by AI agents in sessions.
- **`kirograph_status` pattern section**: when `enablePatterns: true`, shows match count, files affected, rules triggered.
- **`kirograph_security` SAST findings**: overview now includes pattern match count + critical count from `pattern_matches`.
- **`kirograph_impact` pattern warning**: when analyzing blast radius, surfaces pattern matches on the target symbol ("this symbol has 2 SQL injection pattern matches at line N").
- **`kirograph attack-surface` pattern awareness**: routes now show pattern matches found along call paths (up to 5 hops), with pattern-adjusted risk score.
- **`kirograph hotspots --security`**: new mode that scores symbols by severity × caller count, showing only symbols with pattern matches.
- **`symbol_node_id` in pattern_matches**: each match records the enclosing function/method node ID, enabling graph-level queries like "who calls code with SQL injection?"
- **Pattern-aware `kirograph_context`**: context MCP tool surfaces up to 5 pattern findings from relevant files inline.
- **OWASP coverage report** (`kirograph pattern --coverage`): bar chart of rule coverage per category, with match counts and uncovered gap list.
- **Pattern diff** (`kirograph pattern --save-baseline / --diff`): snapshot and diff pattern match counts over time.
- **`fix:` field in pattern rules**: all 10 bundled rules now carry a `fix:` template using ast-grep metavariables. `kirograph pattern --library <id> --fix` applies transformations in-process via `@ast-grep/napi` (no spawned processes). Falls back to range-based text substitution if `commitEdits()` is unavailable.
- **4 new rules for Java and Go**: `sql-injection-java`, `dangerous-reflection-java` (critical/high), `command-injection-go`, `path-traversal-go` (critical/high). Total bundled rules: 14.
- **`symbol_node_id` in `pattern_matches`**: each match now records the enclosing function/method/class node ID. Enables queries like "who calls code containing a SQL injection pattern?" via `findCallersOfPatternMatches()` in `src/patterns/graph.ts`.
- **Pattern-aware `kirograph_context`**: when `enablePatterns: true`, the context MCP tool surfaces up to 5 pattern findings from the relevant files as a `## ⚠ Pattern Findings` section — same inline warning pattern as CVE surfacing.
- **`kirograph pattern --coverage`**: OWASP Top 10 coverage report — bar chart of rules-per-category, match counts, affected files, and "no coverage" gaps. `--format json` for CI.
- **`kirograph pattern --save-baseline [label]` / `--diff [label]`**: save a JSON snapshot of current pattern match counts to `.kirograph/pattern-baseline-<label>.json`, then diff future state against it. Shows NEW/RESOLVED/UNCHANGED buckets with net delta.

### Changed

- `DataFlowAnalyzer.analyze()` now merges `pattern_matches` results with SQL heuristic results when `enablePatterns: true` and data is present — deduplicating by `(filePath, line)` with AST entries preferred. SQL heuristics run unchanged regardless.
- `IndexPipeline` gains a `patterns` phase (after embeddings, before architecture). Non-critical: wrapped in try/catch.
- Incremental sync re-runs patterns for changed files only; file removal deletes corresponding `pattern_matches` rows.
- `InstructionOptions`, `buildInstructionOpts`, and all 27 non-Kiro `installLate` implementations extended with `enablePatterns` parameter.
- `PatternRule` extended with `fix?: string`; `PatternMatch` extended with `fixSuggestion?: string`.
- `pattern_matches` schema extended with `symbol_node_id TEXT` (nullable, indexed) — backward-compatible migration via `tryAlter`.

---

## [0.19.0] - 2026-05-29: Security Module
- **Security module** (`enableSecurity: true`): dependency vulnerability detection with reachability-aware impact analysis. Leverages the existing call graph and architecture layers to classify vulnerabilities as `affected`, `not_affected`, or `under_investigation`.
  - **`enableSecurity` config flag**: Guards the security pipeline. Requires `enableArchitecture: true` (auto-enabled if missing).
  - **CLI commands**:
    - `kirograph security`: Overview of vulnerability status — dependency counts, verdict breakdown, stale data warnings.
    - `kirograph vulns`: List vulnerabilities with severity/verdict filters, `--refresh` for on-demand enrichment, `--add` for manual CVE registration.
    - `kirograph reachability <target>`: Reachability analysis for a CVE ID or package name — verdict, call paths (up to 5), unresolved symbols, impact summary.
    - `kirograph sbom`: Export CycloneDX 1.5 SBOM to stdout or file (`--output`; parent directory created automatically).
    - `kirograph vex`: Export CycloneDX 1.5 VEX with reachability verdicts to stdout or file (`--output`; parent directory created automatically).
  - **MCP tools**:
    - `kirograph_security`: Security overview — vulnerability counts, verdict breakdown, stale data warnings.
    - `kirograph_vulns`: List vulnerabilities with filtering by severity, verdict, and limit.
    - `kirograph_sbom`: Generate CycloneDX 1.5 SBOM JSON.
    - `kirograph_vex`: Generate CycloneDX 1.5 VEX JSON with reachability verdicts.
    - `kirograph_reachability`: Analyze reachability for a CVE ID or package name — verdict, paths, impact summary.
    - `kirograph_vuln_add`: Manually register a CVE against a dependency (private advisories).
  - **`🔒 Security` section** in `kirograph --help`: lists all 5 security commands with options and examples.
  - **14 ecosystem parsers**: npm (+ pnpm-lock.yaml support), Maven, Gradle, Go, pip, pyproject.toml (Poetry/Hatch/PDM/PEP 621), Cargo, NuGet, RubyGems, Composer, Swift PM, Dart/pub, Elixir/Hex — each with lock file resolution for resolved versions.
  - **Batch OSV queries**: `VulnerabilityDatabaseClient.enrichAll()` now uses `/v1/querybatch` (up to 1000 packages per HTTP request) instead of sequential single queries, with automatic fallback to sequential on batch failure. For a project with 200 dependencies, enrichment drops from 200 HTTP requests to 1.
  - **EPSS integration**: After CVE enrichment, `EpssClient` fetches exploitation probability scores from `api.first.org/data/v1/epss` in batches of 500. Scores stored as `epss_score` (0.0–1.0) and `epss_percentile` on each vulnerability. Shown in `kirograph vulns` output; filterable via `--epss <threshold>`.
  - **License compliance**: All manifest plugins (npm, Maven, Cargo, pyproject, NuGet, RubyGems, Composer, pubspec) now extract SPDX license identifiers. New `securityLicensePolicy` config field (`deny`/`warn` arrays with wildcard support). New `kirograph licenses` CLI command and `kirograph_licenses` MCP tool.
  - **Dependency staleness**: New `StalenessChecker` queries npm, PyPI, crates.io, RubyGems, and Packagist registries for latest published versions. Staleness score (0.0–1.0) based on major versions behind + time since latest. New `kirograph staleness` CLI command, `kirograph_staleness` MCP tool, `--stale` flag on `kirograph vulns`, `--refresh-staleness` on `kirograph security`.
  - **Dashboard security overlay**: The interactive graph export (`kirograph export`) now color-codes `dependency` and `vulnerability` nodes by security status (red=affected, amber=investigating, green=not_affected, gray=no data). New `🔒 Security` toolbar button highlights security nodes and dims the rest. Includes legend panel.
  - **`kirograph status` security section**: When `enableSecurity: true`, the status command and `kirograph_status` MCP tool now show a security summary (dep count, vuln count, verdict breakdown, stale warning).
  - **pyproject.toml support** (PEP 621, Poetry, PDM, Hatch) with lock file support (poetry.lock, pdm.lock, uv.lock).
  - **pnpm-lock.yaml support** added to the npm plugin (v5/v6/v9 format).
  - **7 new ecosystems**: NuGet, Gradle, RubyGems, Composer (PHP), Swift PM, Dart/pub, Elixir/Hex — each with lock file resolution.
  - **`securityLicensePolicy`** config field: `{ deny: string[], warn: string[] }` with SPDX wildcard matching (e.g. `GPL-*`).
  - **OSV integration**: Primary vulnerability database via /v1/query endpoint. 30-second timeout per dependency. Staleness tracking with `vulnDataStale` flag.
  - **Reachability analysis**: BFS traversal from entry points through call/import/reference edges. Three verdicts: `affected` (path exists), `not_affected` (no path, no unresolved imports), `under_investigation` (unresolved symbols encountered).
  - **Architecture-aware impact analysis**: Identifies affected layers, entry points, and distinct code paths (capped at 100). Reads `arch_file_layers` table populated by the architecture module.
  - **CycloneDX 1.5 SBOM export**: All dependencies as components with purl, scope, direct/transitive classification, and dependency relationships.
  - **CycloneDX 1.5 VEX export**: Vulnerability entries with reachability-derived analysis states and justifications.
  - **Fix suggestions**: Ecosystem-appropriate upgrade commands (`npm install`, `go get`, `pip install`, `cargo update`, Maven pom.xml update) shown alongside vulnerabilities.
  - **`kirograph_context` integration**: Automatically surfaces security warnings (max 3 CVEs) when queried symbols are reachable from affected vulnerabilities.
  - **Manual CVE registration**: `kirograph vulns --add <cveId> --package <name> --version <ver>` for private/internal advisories.
  - **On-demand refresh**: `kirograph vulns --refresh` triggers fresh enrichment from configured databases.
- **Installer prompt**: "Security analysis?" added to the interactive installer after the Architecture section.
- **Steering file security section**: Full security guidance for agents — 8 tools, proactive triggers (run on dep changes and pre-deploy), EPSS interpretation guide (≥0.5 = patch immediately), 7-step workflow, staleness score reference.
- **`kirograph-security.md` workflow steering file** (`inclusion: manual`): Step-by-step security audit — triage affected CVEs, EPSS-based prioritization, deep-dive reachability, license compliance, staleness check, SBOM/VEX export. Written only when `enableSecurity: true`.
- **`kirograph-architecture.md` workflow steering file** now conditional on `enableArchitecture: true` (same pattern as security).
- **Workflow steering files in CLI agent resources**: All `kirograph-*.md` files (review, debug, onboard, refactor, + architecture/security when enabled) are registered in `.kiro/agents/kirograph.json` so they're activatable via `/kirograph-<name>` slash commands in Kiro CLI.
- **Agent instructions for all 34 non-Kiro targets**: `InstructionOptions` and `buildAgentInstructions` now support `enableArchitecture`, `enableDocs`, `enableData`, `enableSecurity` — each produces a conditional section with tool list and guidance. All 27 `installLate` implementations updated to propagate these flags through `buildInstructionOpts`.
- **`context-warnings.ts` EPSS-aware**: Security warnings surfaced in `kirograph_context` now include EPSS score/percentile, are sorted by EPSS first (actual exploit probability), then CVSS.
- **`kirograph install` UX**: Without `--target`, now prompts "Kiro only (recommended) vs Auto-detect all platforms" instead of immediately entering auto-detect flow.
- **"Did you know?" tips**: Expanded from 8 to 37 tips covering all CLI commands — core graph, indexing, architecture, security (vulns/reachability/licenses/staleness/EPSS), memory, docs, data, export, shell compression, and workflow slash commands (`/kirograph-security`, `/kirograph-review`, etc.).
- **3 new config fields**: `enableSecurity`, `securityDatabases`, `securityAutoEnrich`, `securityLicensePolicy`.
- **Jupyter notebook support** (`.ipynb`): code cells extracted as Python, line numbers remapped to notebook coordinate space. All existing Python symbol kinds (functions, classes, imports, calls) work on notebook code.
- **Flutter full support**:
  - **Architecture layer detection** (`src/architecture/layers/dart.ts`): `screens/pages/views/widgets` → `ui`, `services/providers/blocs/cubits` → `service`, `repositories/data/models/domain` → `data`, `core/utils/helpers/extensions` → `shared`, `routes/navigation` + `main.dart` → `api`.
  - **Widget classification**: `StatelessWidget`, `StatefulWidget`, `HookWidget`, `ConsumerWidget`, `ConsumerStatefulWidget` subclasses → kind `component`.
  - **Flutter framework resolver** (`src/frameworks/flutter.ts`): route extraction from `MaterialApp(routes: {...})`, `GoRouter`, and `@RoutePage()` AutoRoute annotations.
  - **Flutter Method Channel bridge** (`src/resolution/bridges/flutter-channel.ts`): Dart `invokeMethod('name')` → Kotlin/Java/Swift `setMethodCallHandler`. Channel name string is the linking key. `MethodChannel` call→handler: `calls` at 0.7; `EventChannel` stream→handler: `references` at 0.65.
- **`kirograph attack-surface`**: maps all HTTP routes → reachable vulnerable dependencies, with hop count, auth heuristic (detects middleware/guard patterns), exposure level (public/authenticated/internal), and combined risk score. Unique: no other SCA tool traces from routes through the call graph to vulnerable deps.
- **`kirograph security secrets`**: 14-pattern secrets scanner (AWS keys, GitHub tokens, Stripe, JWT, DB URLs, generic API keys, etc.) enriched with call-graph blast radius — shows which function contains the secret and how many entry points reach it. Orders by severity × reachability.
- **`kirograph security flows`**: SAST-lite dangerous data flow detection using the call graph — SQL injection, dangerous eval/exec, unsafe deserialize, weak crypto, path traversal. Each finding tagged with OWASP Top 10 (2021) category.
- **`kirograph security ci-report`**: structured security report for CI/CD — JSON, SARIF 2.1.0 (uploadable to GitHub Security tab as code scanning results), or compact text. `--fail-on` exit codes. Aggregates vulns + secrets into one report.
- **`kirograph attack-surface` / `kirograph supply-chain` / `kirograph dep-confusion` / `kirograph remediation`**: supply chain health (OpenSSF Scorecard, maintainer count, abandonment detection), dependency confusion detection (internal package names that exist in public registries + typosquatting heuristic), and remediation SLA tracking (days open, days with fix available, SLA thresholds by severity: critical=7d, high=30d, medium=90d).
- **OWASP Top 10 mapping** (`src/security/owasp.ts`): utility that maps CVE summaries to OWASP A01–A10 categories. Used by `security flows` and `security ci-report`.
- **Combined risk score** (`risk_score` 0–10): computed per CVE as `reachability_factor × (0.4 × CVSS_normalized + 0.6 × EPSS) × staleness_bonus`. `affected` = 1.0×, `under_investigation` = 0.5×, `not_affected` = 0.1×. Default sort in `kirograph vulns` and `kirograph_vulns`. Shown as colored badge `[Risk: 8.5]`. Top-risk CVE shown in `kirograph security` overview.
- **CVE suppression list** (`.kirograph/security-suppressions.json`): `kirograph vuln suppress <cveId> [--reason] [--expires]`, `kirograph vuln unsuppress <cveId>`, `kirograph vuln suppressions`. Suppressed CVEs are filtered from all output (CLI + MCP). Expired suppressions are auto-pruned on load. New `kirograph_vuln_suppress` MCP tool.
- **CI exit codes** (`--fail-on`): `kirograph vulns --fail-on affected|any|critical|high|epss=N` exits with code 1 when condition is met. `kirograph security --fail-on affected` same. Enables security gates in CI pipelines.
- **Auto-enrich age warning** (`securityEnrichMaxAgeDays`, default 7): `kirograph security` warns when vulnerability data is older than the configured threshold and suggests `kirograph vulns --refresh`.
- **Workspace grouping** (`kirograph vulns --group-by workspace`): groups vulnerabilities by the directory of their source manifest. Silently skipped when all deps are in a single workspace.
- **`kirograph security export`** CLI command: generates a self-contained HTML security dashboard with 6 tabs — Overview (stat cards, verdict bar chart, top 5 CVEs by EPSS×CVSS), Vulnerabilities (filterable table with EPSS badges, expandable call paths), SBOM (component list + one-click CycloneDX JSON download), VEX (analysis states + one-click download), Licenses (policy violations highlighted), Staleness (score bars, sortable table). Use `--open` to open immediately in the browser.
- **Android/Kotlin React Native bridge** (`src/resolution/bridges/android-rn.ts`): `@ReactMethod` → JS `NativeModules.Module.method()` call edges, `NativeEventEmitter` binding edges, `@ReactProp` setter → JSX attribute usage edges.
- **10 new languages**: ReScript (full — WASM in tree-sitter-wasms), SQL, R, Julia, PowerShell, Perl, Astro, GDScript, Nix, Verilog/SystemVerilog (file tracking + node kind handlers ready; WASMs compiled via `scripts/compile-grammars.sh`). KiroGraph now covers 33+ languages, matching or exceeding all compared tools.

### Fixed

- **`security-schema.sql` not copied to dist**: Build script `copyAssets()` was missing the copy, causing `no such table: sec_dependencies` on all security commands after a clean install.
- **`kirograph vex/sbom --output`**: Crashed with `EROFS` when output directory didn't exist. Both now call `mkdirSync(..., { recursive: true })` before writing.
- **`kirograph uninit`**: Only removed `kirograph.md` from `.kiro/steering/`. Now removes all `kirograph-*.md` files (main + all workflow files).
- **`kirograph_reachability` MCP parameter**: Documented as `cve` (CVE-only) in several places; corrected to `target` which accepts both CVE IDs and package names.
- **`kirograph_vuln_add` MCP parameters**: Corrected `cve` → `cveId`, removed non-existent `version` param, added `fixedVersion`.
- **`--severity` filter**: Docs incorrectly described as comma-separated; accepts a single value.

### Changed

- MCP tool count: 37 → 45 (`kirograph_security`, `kirograph_vulns`, `kirograph_sbom`, `kirograph_vex`, `kirograph_reachability`, `kirograph_vuln_add`, `kirograph_licenses`, `kirograph_staleness`).
- `IndexProgress.phase` type extended with `'security'` phase.
- `NodeKind` extended with `'dependency' | 'vulnerability'`.
- `EdgeKind` extended with `'has_vulnerability' | 'depends_on' | 'declared_in'`.
- `GraphDatabase` exposes `applySecuritySchema()` with automatic migration for new columns (`epss_score`, `epss_percentile`, `license`, `latest_version`, `staleness_score`, etc.) on existing databases.
- Installer `installLate` signature extended with `enableSecurity` and `enableArchitecture` parameters across all 27 non-Kiro target implementations.
- `ConfigPatch` type extended with `enableSecurity` and `securityLicensePolicy`.
- `SteeringOptions` extended with `enableArchitecture`, `enableDocs`, `enableData`, `enableSecurity` — all are now properly conditional in both Kiro steering and non-Kiro agent instructions.
- Build script copies `security-schema.sql` to dist.
- `KIROGRAPH_TOOL_NAMES` updated with 8 new security tools.
- **Community detection: Louvain → Leiden**: refinement phase added after local move — guarantees all communities are internally well-connected. Public API unchanged; `CommunityResult` gains `algorithm: 'leiden'`.
- Bridge resolver count: 6 → 8 (added `android-rn-bridge`, `flutter-channel-bridge`).

---

## [0.18.6] - 2026-05-22: Antigravity, Gemini CLI & OpenCode Fixes

### Fixed

- **Antigravity IDE target rewritten**: MCP is now correctly documented as user-scoped (`~/.gemini/antigravity/mcp_config.json`) — installer prints setup instructions instead of writing to a wrong path. Hooks now written to `.agents/hooks.json` (workspace-level) with `Stop` event. Passes `hasHooks: true`.
- **Gemini CLI target rewritten**: No longer an alias for Antigravity. Now a full implementation writing MCP + hooks to `.gemini/settings.json` with `SessionEnd` event. Uses correct Gemini CLI hook format. Passes `hasHooks: true`.
- **OpenCode target enhanced**: Added `.opencode/plugins/kirograph-sync.js` auto-sync plugin that fires on `session.idle` event. Passes `hasHooks: true`. MCP and instructions config unchanged (already correct).

### Changed

- Hook-enabled targets: 7 → 10 (added Antigravity, Gemini CLI, OpenCode).
- Targets with Session Hygiene fallback: 26 → 23.

---

## [0.18.5] - 2026-05-22: Hooks & Session Hygiene

> ⚠️ Community-contributed, vibecoded, unverified. PRs welcome for fixes.

### Added

- **Auto-sync hooks for 5 targets** that support lifecycle events:
  - **Cursor**: `.cursor/hooks.json` — `stop` → `kirograph sync --quiet`. Optional `beforeShellExecution` compression hint.
  - **Windsurf**: `.windsurf/hooks.json` — `post_cascade_response` → `kirograph sync --quiet`.
  - **Claude Code**: `.claude/settings.json` hooks — `Stop` → `kirograph sync --quiet`.
  - **GitHub Copilot**: `.github/hooks.json` — `session-end` → `kirograph sync --quiet`.
  - **Cline**: `.clinerules/hooks/task_completed` — executable shell script that syncs.
  - **Codex CLI**: `.codex/hooks.json` — `Stop` → `kirograph sync --quiet`.
- **"Session Hygiene" section** in agent instructions for all targets without hooks (25+ targets). Tells the agent to manually run `kirograph sync` at session start/end and store observations before ending.
- **`hasHooks` option** in `InstructionOptions` — targets with hooks pass `true` to suppress the session hygiene section.

### Changed

- Cursor, Windsurf, Claude Code, Copilot, and Cline targets now pass `hasHooks: true` to `buildInstructionOpts`, suppressing the manual sync reminder.
- `uninit` for all 5 hook-enabled targets now cleans up hook entries/files.

---

## [0.18.4] - 2026-05-22: Tier 4 — Full Coverage

> ⚠️ Community-contributed, vibecoded, unverified. PRs welcome for fixes.

### Added

- **Generic print-only target factory** (`src/bin/installer/targets/generic.ts`): declarative config for tools without a well-known project-level MCP config path. Writes `.kirograph/<target>.md` and prints setup instructions.
- **9 new print-only targets**: Mistral Vibe (`--target mistral-vibe`), IBM Bob (`--target ibm-bob`), Crush (`--target crush`), Droid Factory (`--target droid-factory`), ForgeCode (`--target forgecode`), iFlow CLI (`--target iflow`), Qwen Code (`--target qwen`), Atlassian Rovo Dev (`--target rovo`), Qoder (`--target qoder`).
- **Install target count**: 24 → 33.

### Fixed

- **`buildAgentInstructions` now includes all enabled features**: shell compression (`kirograph_exec` section with level-specific examples), memory (`kirograph_mem_search`/`kirograph_mem_store` guidance), and the full decision guide table. Previously non-Kiro targets only got basic tool guidance + caveman rules, missing compression and memory sections entirely.
- **All 32 non-Kiro targets** now pass `shellCompressionLevel` and `enableMemory` through to `buildAgentInstructions` via the new `buildInstructionOpts` helper. Feature parity with the Kiro steering file.

---

## [0.18.3] - 2026-05-22: Tier 3 IDE Expansion

> ⚠️ Community-contributed, vibecoded, unverified. PRs welcome for fixes.

### Added

- **Augment Code install target** (`--target augment`): `.augment/mcp.json` + generated block in `augment-guidelines.md`.
- **Kilo Code install target** (`--target kilo`): `.kilo/mcp_settings.json` + generated block in `.kilorules`.
- **Sourcegraph Amp install target** (`--target amp`): `.amp/config.json` MCP + `.amp/instructions.md`.
- **Devin install target** (`--target devin`): `devin.json` MCP + generated block in `AGENTS.md`.
- **Replit Agent install target** (`--target replit`): generated block in `AGENTS.md` + prints MCP setup instructions.
- **Block Goose install target** (`--target goose`): generated block in `AGENTS.md` + prints `goose mcp add` command.
- **OpenHands install target** (`--target openhands`): `.openhands/config.json` MCP + generated block in `AGENTS.md`.
- **Tabnine install target** (`--target tabnine`): `.tabnine/mcp.json` + `.tabnine/instructions.md`.
- **Install target count**: 16 → 24.

---

## [0.18.2] - 2026-05-22: Tier 2 IDE Expansion

> ⚠️ Community-contributed, vibecoded, unverified. PRs welcome for fixes.

### Added

- **Continue install target** (`--target continue`): `.continue/config.json` MCP + `.continue/rules/kirograph.md`.
- **Roo Code install target** (`--target roo`): `.roo/mcp.json` + generated block in `.roorules`.
- **Warp install target** (`--target warp`): `.warp/mcp.json` + `.warp/rules/kirograph.md`.
- **Aider install target** (`--target aider`): generated block in `CONVENTIONS.md` + prints MCP CLI flag.
- **Trae install target** (`--target trae`): `.trae/mcp.json` + `.trae/rules/kirograph.md`.
- **Install target count**: 11 → 16.

---

## [0.18.1] - 2026-05-22: Tier 1 IDE Expansion

> ⚠️ Community-contributed, vibecoded, unverified. PRs welcome for fixes.

### Added

- **Windsurf install target** (`--target windsurf`): `.windsurf/mcp.json` + generated block in `.windsurfrules`.
- **GitHub Copilot install target** (`--target copilot`): `.github/copilot-mcp.json` + generated block in `.github/copilot-instructions.md`.
- **Cline install target** (`--target cline`): `.cline/mcp_settings.json` + generated block in `.clinerules`.
- **JetBrains Junie install target** (`--target junie`): `.junie/mcp.json` + generated block in `.junie/guidelines.md`.
- **Gemini CLI install target** (`--target gemini-cli`): alias for `antigravity` (shares `.gemini/settings/mcp.json` + `GEMINI.md`).
- **Install target count**: 6 → 11.

### Changed

- `InstallTarget` type extended with `'windsurf' | 'cline' | 'copilot' | 'junie' | 'gemini-cli'`.
- `kirograph install --target` now dynamically lists all available targets in help and error messages.
- README and docs updated with all Tier 1 targets.

---

## [0.18.0] - 2026-05-22: Multi-IDE Expansion

### Added

- **Cursor install target** (`--target cursor`): full integration for Cursor IDE.
  - `.cursor/mcp.json`: project-scoped MCP server registration (same `mcpServers` format Cursor expects).
  - `.cursor/rules/kirograph.mdc`: always-active Cursor rule with `alwaysApply: true` frontmatter, teaching the agent to prefer graph tools over grep/glob.
  - `.kirograph/cursor.md`: reference copy of agent instructions.
  - `uninit --target cursor`: removes MCP entry and rule file cleanly.
- **Antigravity install target** (`--target antigravity`): full integration for Google Antigravity IDE.
  - `.gemini/settings/mcp.json`: project-scoped MCP server registration.
  - `GEMINI.md`: generated KiroGraph instruction block (upsert pattern, safe to re-run).
  - `.kirograph/antigravity.md`: reference copy of agent instructions.
  - `uninit --target antigravity`: removes MCP entry and GEMINI.md block cleanly.
- **OpenCode install target** (`--target opencode`): full integration for OpenCode (SST terminal agent).
  - `.opencode.json`: MCP server registration (`mcp.kirograph` with `type: "local"`) + `instructions` array referencing `.kirograph/opencode.md`.
  - `.kirograph/opencode.md`: reference copy of agent instructions.
  - `uninit --target opencode`: removes MCP entry and instructions reference from `.opencode.json`.
- **Install target count**: 3 → 6 (kiro, claude, codex, cursor, antigravity, opencode).

### Changed

- `InstallTarget` type extended: `'kiro' | 'claude' | 'codex'` → `'kiro' | 'claude' | 'codex' | 'cursor' | 'antigravity' | 'opencode'`.
- `kirograph install --target` help text and error messages updated to include `cursor`, `antigravity`, and `opencode`.
- README and docs updated with Cursor, Antigravity, and OpenCode usage instructions in the "Other Tools (Experimental)" section.

## [0.17.1] - 2026-05-26: Multi-Platform Auto-Detection & Gap Closure

### Added

- **Multi-platform auto-detection**: `kirograph install` (no flags) now auto-detects installed AI coding tools and offers to configure them all. Supports `--all` (skip prompt) and `--target all` as aliases.
- **`kirograph_flows` MCP tool + CLI**: Trace execution flows from entry points (routes, handlers, main functions) through the call graph, sorted by criticality scoring.
- **`kirograph_communities` MCP tool + CLI**: Louvain-based community detection clusters related code. Auto-splits oversized communities. Shows modularity, inter-community coupling, and dominant directories.
- **`kirograph_refactor` MCP tool + CLI**: Two modes — `rename` (preview all locations referencing a symbol) and `suggest` (community-driven refactoring suggestions: move, split, extract candidates).
- **Edge confidence scoring**: Edges now carry `confidence` (extracted/inferred/ambiguous) and `confidence_score` (0.0–1.0). Resolution-created edges are marked as inferred; ambiguous when multiple candidates exist.
- **Estimated context savings**: `kirograph_context` responses now include a savings footer showing graph tokens vs naive file-read tokens.
- **Workflow steering files**: 5 task-specific steering files generated on install (review, debug, architecture, onboard, refactor) with `inclusion: manual` for on-demand use.
- **Graph export formats**: `kirograph export graphml` (Gephi/yEd), `kirograph export cypher` (Neo4j), `kirograph export obsidian` (Markdown vault with wikilinks).
- **Reproducible benchmarks**: `kirograph benchmark` CLI command clones repos at pinned SHAs, indexes them, runs predefined queries, and measures token efficiency. Results in `benchmarks/results/`.
- **Copilot CLI target**: New `--target copilot-cli` writes MCP config to `~/.copilot/mcp-config.json` with `servers` key.
- **`kirograph status --integrations`**: Shows which platforms are configured vs detected-but-not-configured.
- **iOS/React Native/Expo cross-language bridging**: 7 bridge resolvers synthesize edges across language boundaries — Swift ↔ ObjC, RN Legacy Bridge, TurboModules, Expo Modules, Native Events, Fabric/Paper Views. Enables `kirograph_callers`, `kirograph_impact`, and `kirograph_flows` to trace calls across Swift/ObjC/Java/Kotlin/JS boundaries.
- **`kirograph_read` MCP tool + CLI**: File read with session caching (re-reads of unchanged files cost ~13 tokens) and 7 read modes: `full`, `map`, `signatures`, `diff`, `lines`, `imports`, `exports`. Map and signatures modes use graph data — no file read needed.
- **`kirograph_budget` MCP tool + CLI**: Context budget governance — tracks cumulative token consumption per session with configurable limits (`contextBudget` in config). Warns at threshold, throttles at limit.
- **Temporal facts in memory**: Observations now support `valid_from`, `valid_until`, `superseded_by`, and `fact_type` fields. `kirograph_mem_search` gains `asOf` parameter for temporal queries. Expired/superseded facts are filtered automatically.

### Fixed

- **Windsurf**: Now writes MCP config directly to `~/.codeium/windsurf/mcp_config.json` (was print-only).
- **Antigravity**: Now writes MCP config directly to `~/.gemini/antigravity/mcp_config.json` (was print-only).
- **Copilot**: Now writes to both `.vscode/mcp.json` (with `servers` key for VS Code Copilot Chat) and `.github/copilot-mcp.json` (with `mcpServers` key for agent mode).
- **Cline**: Now writes MCP config to `.cline/mcp_settings.json` (was print-only).
- **Qoder**: Promoted from generic print-only to proper target writing `.qoder/mcp.json`.
- **Qwen**: Promoted from generic print-only to proper target writing `~/.qwen/settings.json`.
- **Idempotent re-install**: `writeMcpServersConfig` now returns false and skips if kirograph is already configured (no overwrite).
- **Uninit for user-scoped configs**: Windsurf, Antigravity, Copilot CLI, and Qwen uninit now removes the kirograph entry from user-scoped config files.

### Changed

- Install command default behavior: without `--target`, auto-detects platforms instead of defaulting to Kiro.
- `--dry-run` flag added to install command.
- Target count increased from 33 to 34 (added copilot-cli).

---

## [0.17.0] - 2026-05-24: Data Navigation

### Added

- **Data module** (`enableData: true`): indexes tabular data files (CSV, TSV, JSONL, JSON, Excel, Parquet) for structured querying. Inspired by [jDataMunch-MCP](https://github.com/jgravelle/jdatamunch-mcp), implemented natively in TypeScript with full kirograph integration.
  - **`kirograph_data_list` MCP tool**: List all indexed datasets with row counts, column counts, and file sizes.
  - **`kirograph_data_describe` MCP tool**: Full schema profile — column names, inferred types, cardinality, null percentages, min/max, sample values, NL summaries, validation rules, and sample data generation hints.
  - **`kirograph_data_query` MCP tool**: Filtered row retrieval with 10 structured operators (eq, neq, gt, gte, lt, lte, contains, in, is_null, between). Parameterized SQL, zero injection surface. Anti-loop detection warns on excessive pagination.
  - **`kirograph_data_aggregate` MCP tool**: Server-side GROUP BY — count, sum, avg, min, max, count_distinct. Computation in SQLite, only results enter context.
  - **`kirograph_data_search` MCP tool**: Search column names and sample values by keyword within a dataset.
  - **`kirograph_data_join` MCP tool**: Cross-dataset SQL JOIN (inner, left, right) with column projection.
  - **`kirograph_data_correlations` MCP tool**: Pairwise Pearson correlations between numeric columns. Discovers hidden relationships without loading data.
  - **`kirograph_data_quality` MCP tool**: Data quality triage — rank columns by composite risk score (null rate, cardinality anomalies, type issues).
  - **6 format parsers**: CSV/TSV (built-in, streaming), JSONL/NDJSON (built-in, streaming), JSON array (built-in, streaming), Excel .xlsx/.xls (optional dep: `xlsx`), Parquet (optional dep: `parquetjs-lite`).
  - **Column profiler**: Type inference (string, integer, float, boolean, date, null), cardinality, null counting, min/max, mean, sample values, auto-generated NL summaries.
  - **Streaming parser**: Never loads full file into memory. Processes line-by-line (CSV/JSONL) or in chunks (Excel/Parquet).
  - **Incremental indexing**: Content hash (SHA-256) per file. Only re-indexes files that changed on disk.
  - **Code ↔ data linker** (`src/data/linker.ts`): Detects file path references in source code (Node.js `readFileSync`, Python `pd.read_csv`, SQL `COPY FROM`, generic path strings). Populates `data_code_refs` during indexing.
  - **`kirograph_context` enrichment** (opt-in): When `dataContextLimit > 0`, relevant dataset schemas are surfaced alongside code symbols. Disabled by default.
  - **Test fixture awareness**: `kirograph affected` now includes test files that reference changed data files via `data_code_refs`.
  - **Schema drift detection**: `data_dataset_history` table tracks profile snapshots on each re-index. `kirograph data drift` compares latest two snapshots (added/removed/changed columns, row count delta).
  - **Validation rules extraction**: Infers validation rules from column profiles (required, type, range, enum, uniqueness).
  - **Sample data generation hints**: From column profiles, provides hints for generating realistic test data.
  - **NL summaries**: Auto-generated natural-language summaries for each column based on profile patterns.
  - **Anti-loop detection**: Warns when agent paginates row-by-row (>5 sequential queries with incrementing offsets).
  - **Token budget enforcement**: Responses exceeding `dataMaxResponseTokens` are truncated with a clear message.
  - **CLI** (13 commands): `kirograph data {list,describe,query,aggregate,search,index,reindex,join,correlations,quality,history,drift,lint}`.
  - **Token savings tracking**: Data tools tracked as `'data'` source in `kirograph_gain` with naive cost heuristics (95–99% savings vs reading raw data files).
  - **`kirograph_status` enhanced**: Shows data stats (datasets, rows, columns, source size) when enabled.
  - **Sync pipeline integration**: Data files are re-indexed automatically during `kirograph index` and `kirograph sync` with dedicated progress phase.
  - **Architecture layer auto-assignment**: Data files are assigned to a `data` layer when architecture analysis is enabled.
- **Installer prompt**: "Tabular data indexing?" added to the interactive installer. Follow-up prompts for Excel/Parquet optional deps and `dataContextLimit`.
- **Steering file data section**: Teaches the agent to use `kirograph_data_*` tools. Conditionally included when data is enabled.
- **9 new config fields**: `enableData`, `dataInclude`, `dataExclude`, `dataLinkCode`, `dataContextLimit`, `dataMaxFileSize`, `dataMaxRows`, `dataQueryLimit`, `dataMaxResponseTokens`.

### Changed

- MCP tool count: 29 → 37 (`kirograph_data_list`, `kirograph_data_describe`, `kirograph_data_query`, `kirograph_data_aggregate`, `kirograph_data_search`, `kirograph_data_join`, `kirograph_data_correlations`, `kirograph_data_quality`).
- `kirograph_gain` output now shows five source categories: Graph tools, Docs tools, Data tools, Compression, Memory.
- `TokenSavingsRecord.source` type: `'exec' | 'graph' | 'memory' | 'docs'` → `'exec' | 'graph' | 'memory' | 'docs' | 'data'`.
- `IndexProgress.phase` type extended with `'docs'` and `'data'` phases.
- Progress rendering: docs and data indexing now have dedicated progress output (previously incorrectly used the `architecture` phase).
- `GraphDatabase` exposes `applyDataSchema()` for data module access.
- Installer `installLate` signature extended with `enableData` parameter.
- `ConfigPatch` type extended with `enableData` and `dataContextLimit`.
- Build script copies `data-schema.sql` to dist.
- `KIROGRAPH_TOOL_NAMES` updated with 8 new data tools.

---

## [0.16.0] - 2026-05-24: Documentation Navigation

### Added

- **Documentation module** (`enableDocs: true`): indexes project documentation by heading hierarchy for section-level retrieval. Inspired by [jDocMunch-MCP](https://github.com/jgravelle/jdocmunch-mcp), implemented natively in TypeScript with full kirograph integration.
  - **`kirograph_docs_toc` MCP tool**: Table of contents for a file or the whole project. Flat or tree mode.
  - **`kirograph_docs_search` MCP tool**: FTS5-powered search across documentation sections. Independent from code search.
  - **`kirograph_docs_section` MCP tool**: Retrieve full content of a section by stable ID. Optional context mode (ancestor chain + child summaries).
  - **`kirograph_docs_outline` MCP tool**: Heading hierarchy for a single document.
  - **`kirograph_docs_refs` MCP tool**: Bidirectional code ↔ doc cross-references via `qualified_name`.
  - **9 format parsers**: Markdown (.md, .mdx, .cheatmd), reStructuredText (.rst), AsciiDoc (.adoc, .asciidoc), RDoc (.rdoc), Org-mode (.org), HTML (.html, .htm), Plain text (.txt), OpenAPI/Swagger (.yaml, .yml, .json — content-detected).
  - **Code linker**: Detects backtick references, CamelCase identifiers, and snake_case patterns in doc content, resolves against the code graph, stores as `doc_code_refs`.
  - **`kirograph_context` enrichment** (opt-in): When `docsContextLimit > 0`, relevant doc sections are surfaced alongside code symbols. Disabled by default — user chooses the cap during install.
  - **CLI mirrors all MCP tools**: `kirograph docs {toc,search,section,outline,refs,reindex,lint,reembed}`.
  - **`kirograph docs lint`**: Health checks — broken code refs, stale sections, FTS desync, orphan refs.
  - **Stable section IDs**: Format `{file_path}::{ancestor-chain/slug}#{level}`. Stable across re-indexing when path, heading text, level, and parent chain don't change.
  - **Incremental indexing**: Content hash (SHA-256) per section. Only re-indexes files that changed on disk.
  - **Token savings tracking**: Docs tools tracked as `'docs'` source in `kirograph_gain` with naive cost heuristics (92–97% savings vs reading full doc files).
  - **`kirograph_status` enhanced**: Shows docs stats (files, sections, code refs) when enabled.
  - **Sync pipeline integration**: Docs are re-indexed automatically during `kirograph index` and `kirograph sync`.
- **Installer prompt**: "Documentation indexing (section-level retrieval)?" added to the interactive installer. Follow-up prompt for `docsContextLimit` when enabled.
- **Steering file docs section**: Teaches the agent to use `kirograph_docs_*` tools. Conditionally included when docs is enabled.
- **8 new config fields**: `enableDocs`, `docsInclude`, `docsExclude`, `docsLinkCode`, `docsContextLimit`, `docsContextThreshold`, `docsMaxFileSize`, `docsSummarization`.

### Changed

- MCP tool count: 24 → 29 (`kirograph_docs_toc`, `kirograph_docs_search`, `kirograph_docs_section`, `kirograph_docs_outline`, `kirograph_docs_refs`).
- `kirograph_gain` output now shows four source categories: Graph tools, Docs tools, Compression, Memory.
- `TokenSavingsRecord.source` type: `'exec' | 'graph' | 'memory'` → `'exec' | 'graph' | 'memory' | 'docs'`.
- `GraphDatabase` exposes `applyDocsSchema()` for docs module access.
- Installer `installLate` signature extended with `enableDocs` parameter.
- Build script copies `docs-schema.sql` to dist.

---

## [0.15.0] - 2026-05-21: Memory

### Added

- **Memory subsystem** (`enableMemory: true`): persistent cross-session observations stored in isolated `mem_*` tables. Zero LLM tokens on write, minimal tokens on read. Inspired by [cavemem](https://github.com/JuliusBrussee/cavemem).
  - **`kirograph_mem_search` MCP tool**: Hybrid FTS5 + vector search over observations. Supports filtering by kind and session.
  - **`kirograph_mem_store` MCP tool**: Store observations with automatic caveman compression (if enabled), symbol detection, and embedding.
  - **`kirograph_mem_timeline` MCP tool**: Chronological session and observation listing.
  - **`kirograph_mem_status` MCP tool**: Memory health — session count, observations, embedding coverage, model mismatch detection.
  - **CLI mirrors all MCP tools**: `kirograph mem {search,store,timeline,status,prune,export,import,reembed,lint}`.
  - **Observations linked to code symbols**: Detected identifiers in observation text are matched against the graph and stored as `qualified_name` links (stable across reindex).
  - **`kirograph_context` enhanced**: Surfaces relevant memory observations alongside code symbols when memory is enabled (capped at 3 observations, 500 tokens).
  - **`kirograph_impact` enhanced**: Shows related memory observations for the target symbol ("why it was built this way" alongside "what breaks").
  - **`kirograph-mem-capture` hook**: `agentStop` hook that prompts the agent to store important observations at session end. Memory accumulates automatically — the agent decides what's worth remembering.
  - **Caveman compression conditional**: Observations compressed only if `cavemanMode` is not `off`. Uses the same level the user chose during install.
  - **Deduplication**: SHA-256 content hash prevents storing the same observation twice.
  - **Privacy**: `<private>...</private>` blocks stripped at write boundary. Path exclusion patterns via `memoryExcludePatterns` config.
  - **Auto-session management**: Sessions auto-created on first write, auto-closed after configurable inactivity timeout (default: 2 hours).
  - **`kirograph mem lint`**: Health checks — stale symbol links, embedding model mismatch, orphan observations, FTS desync, stale sessions. `--fix` flag for auto-repair.
  - **`kirograph mem reembed`**: Re-embed all observations when the embedding model changes.
  - **`kirograph mem export/import`**: JSONL (round-trip) and Markdown (human-readable) export formats.
  - **Token savings tracking**: Memory tools tracked as `'memory'` source in `kirograph_gain` with naive cost heuristics.
- **Installer prompt**: "Enable memory: persistent cross-session observations?" added to the interactive installer.
- **Steering file memory section**: Teaches the agent to use `kirograph_mem_search` and `kirograph_mem_store`. Conditionally included when memory is enabled.
- **8 new config fields**: `enableMemory`, `memorySearchAlpha`, `memoryKeepRaw`, `memoryMaxObservations`, `memorySessionTimeout`, `memoryContextLimit`, `memoryContextThreshold`, `memoryExcludePatterns`.

### Changed

- MCP tool count: 20 → 24 (`kirograph_mem_search`, `kirograph_mem_store`, `kirograph_mem_timeline`, `kirograph_mem_status`).
- `kirograph_gain` output now shows three source categories: Graph tools, Compression, Memory.
- `TokenSavingsRecord.source` type: `'exec' | 'graph'` → `'exec' | 'graph' | 'memory'`.
- `GraphDatabase` exposes `applyMemorySchema()` and `getRawDb()` for memory module access.
- `KiroGraph` class exposes `getDatabase()` accessor.
- Installer `installLate` signature extended with `enableMemory` parameter.

## [0.14.1] - 2026-05-21: Hook Consolidation & Uninit Fixes

### Changed

- **Hooks consolidated**: Replaced four per-file hooks (`kirograph-mark-dirty-on-save`, `kirograph-mark-dirty-on-create`, `kirograph-sync-on-delete`, `kirograph-sync-if-dirty`) with a single `agentStop` hook (`kirograph-sync-if-dirty.kiro.hook`) that uses `askAgent` to tell the agent to sync if any files changed during the session.
- **Hook file extension**: Migrated from `.json` to `.kiro.hook` extension. The installer automatically migrates existing `.json` hooks and removes legacy files.
- **Compression hint hook**: `kirograph-compress-hint.kiro.hook` now uses `.kiro.hook` extension (was `.json`).

### Fixed

- **`kirograph uninit`**: fixed uninit command failing to fully clean up integration files.

## [0.14.0] - 2026-05-19: Shell Compression

### Added

- **Shell compression engine** (`src/compression/`): Filters and compresses shell command outputs to reduce token consumption by 60-90%. Inspired by [rtk](https://github.com/rtk-ai/rtk), implemented in pure TypeScript with no external dependencies.
  - **6 command family filters**: git, test runners (jest/vitest/pytest/cargo test/go test/rspec/minitest), linters/build (eslint/tsc/ruff/clippy/cargo build/prettier/biome/golangci-lint/rubocop/next build), file listings (ls/find/tree), docker/k8s (docker ps/images/logs, kubectl pods/logs/services), package managers (npm/pip/bundle/pnpm/yarn).
  - **Generic fallback filter**: deduplication + truncation for unrecognized commands.
  - **3 compression levels**: `normal` (balanced), `aggressive` (grouped/limited), `ultra` (counts and summaries only).
  - **Error preservation**: failed commands always show full diagnostic output regardless of compression level.
- **`kirograph_exec` MCP tool**: Run any shell command and return token-optimized output. Works standalone without requiring KiroGraph to be initialized. Supports `command`, `cwd`, `level`, and `timeout` parameters.
- **`kirograph_gain` MCP tool**: Query token savings statistics by period (`session`, `today`, `week`, `all`). Returns total commands, savings percentage, breakdown by command family, and recent history.
- **`kirograph gain` CLI command**: Token savings analytics with `--graph` (ASCII chart), `--history`, `--daily`, `--json`, and `--period` options.
- **`kirograph compression` CLI command**: Set shell compression level (`off | normal | aggressive | ultra`). Mirrors the caveman command pattern with arrow-key display of available levels.
- **`shellCompressionLevel` config field** (default: `'normal'`): Controls the default compression level and whether the hook/steering are installed. Supports legacy `enableCompression` boolean via automatic migration.
- **Installer prompt**: "Enable shell compression (kirograph_exec)?" added to the interactive installer alongside caveman mode.
- **`kirograph-compress-hint.json` hook**: `preToolUse` hook on shell commands that reminds the agent to use `kirograph_exec` for supported command families. Only installed when compression is enabled.
- **Steering file compression section**: Teaches the agent when and how to use `kirograph_exec`, with examples and level descriptions. Conditionally included based on `enableCompression`.
- **Token savings tracker** (`src/compression/tracker.ts`): JSONL-based analytics stored in `.kirograph/token-savings.jsonl`. Session-aware, auto-rotating at 500KB.
- **`compact` format for `kirograph_files`**: New output format showing directory summaries with file counts and language breakdown.
- **Token savings in `kirograph_status`**: Status output now includes session compression stats when available.
- **Documentation updates**: MCP tools docs page updated with `kirograph_exec` and `kirograph_gain` tool cards and sidebar links.

### Changed

- MCP tool count: 18 → 20 (`kirograph_exec`, `kirograph_gain`).
- `kirograph_files` format enum: `tree | flat | grouped` → `tree | flat | grouped | compact`.
- `writeHooks()` now accepts `{ enableCompression?: boolean }` to conditionally include the compression hint hook.
- `writeSteering()` now accepts a `SteeringOptions` object (backward-compatible with the old string signature).
- `TargetInstaller.installLate()` signature extended with `enableCompression` parameter.
- Help output updated with `compression` and `gain` commands in the Agent & Configuration section.

---

## [0.13.1] - 2026-05-18: Multi-client Support

### Added

- **Multi-client installer targets** (`--target claude`, `--target codex`). KiroGraph can now be installed for Claude Code and Codex in addition to Kiro. All targets share the same `.kirograph/` data; installing another target only writes that tool's integration files. Contributed by [Alessandro Franceschi](https://www.linkedin.com/in/alessandrofranceschi/).
  - `kirograph install --target claude`: writes `.mcp.json`, `.kirograph/claude.md`, and imports it from `CLAUDE.md`.
  - `kirograph install --target codex`: writes `.kirograph/codex.md`, generates a KiroGraph block in `AGENTS.md`, and prints the `codex mcp add` command.
- **Centralized MCP tool name list** (`src/mcp/tool-names.ts`): single source of truth for all 18 tool names, used by the installer, CLI agent config, and MCP server registration.
- **Split uninstall prompts**: `kirograph uninit` now asks separately whether to remove integration files and whether to remove `.kirograph/` data. Supports `--target kiro|claude|codex|all`.
- **`kirograph uninstall` alias** for `kirograph uninit`.
- **Shared agent instructions builder** (`src/bin/installer/instructions.ts`): generates tool guidance for Claude and Codex targets, with caveman mode support.
- **Credits section** in README and docs with contributor attributions.

### Changed

- `kirograph install` without `--target` defaults to `kiro` (no behavior change for existing users).
- `autoApprove` list in Kiro MCP config now includes all 18 tools (previously missing `kirograph_hotspots`, `kirograph_surprising`, `kirograph_diff`).
- README and docs restructured to clearly position Kiro as the primary supported target, with other tools marked as experimental.

---

## [0.13.0] - 2026-05-18: Language & Framework Expansion

### Added

- **14 new languages**: Scala (`.scala`, `.sc`, `.sbt`), Lua (`.lua`), Zig (`.zig`, `.zon`), Bash (`.sh`, `.bash`, `.zsh`), OCaml (`.ml`, `.mli`), Elm (`.elm`), Solidity (`.sol`), Vue (`.vue`), Objective-C (`.m`), YAML (`.yaml`, `.yml`), HCL/Terraform (`.tf`, `.tfvars`), CSS (`.css`), SCSS/Sass (`.scss`, `.sass`), and HTML (`.html`, `.htm`). YAML, CSS, and HTML use pre-compiled WASM grammars from `tree-sitter-wasms`. HCL uses a WASM grammar built from [tree-sitter-grammars/tree-sitter-hcl](https://github.com/tree-sitter-grammars/tree-sitter-hcl) and SCSS from [tree-sitter-grammars/tree-sitter-scss](https://github.com/tree-sitter-grammars/tree-sitter-scss), both bundled in `src/extraction/wasm/`.
- **17 new framework resolvers:**
  - **Play (Scala)**: detects Play Framework via `build.sbt`/`plugins.sbt`. Resolves controller, service, and model references. Extracts routes from `conf/routes` and Akka HTTP / http4s DSL patterns.
  - **Nuxt / Vue**: detects Nuxt via `nuxt.config.ts` and Vue via `package.json`. Resolves composables (`useXxx`), auto-imported components (PascalCase → file lookup), and Pinia stores. Extracts file-based routes from `pages/` and server API routes from `server/api/`.
  - **Solidity**: detects Hardhat/Foundry/Truffle projects. Resolves interface references (`IERC20`, etc.), contract inheritance, and library function calls.
  - **SST**: detects SST via `sst.config.ts` or `sst` in `package.json`. Resolves Lambda handler strings to actual function symbols. Extracts API routes from `api.route()` calls and route object literals.
  - **AWS CDK**: detects CDK via `cdk.json` or `aws-cdk-lib` in dependencies. Resolves handler strings and Stack/Construct class references. Extracts API Gateway routes from `addMethod`/`addResource`/`addRoutes` patterns.
  - **Serverless Framework**: detects via `serverless.yml`/`serverless.ts`. Resolves handler strings. Extracts HTTP event routes from YAML config (`- http: GET /users`) and TypeScript config.
  - **AWS SAM**: detects via `template.yaml` with `AWS::Serverless` transform or `samconfig.toml`. Resolves handler strings. Extracts API/HttpApi event routes from SAM template YAML.
  - **Terraform / OpenTofu**: detects via `.terraform/` directory or `.tf` files. Extracts resources, data sources, modules, variables, outputs, and locals as graph nodes via regex-based parsing. Resolves cross-file resource, module, and variable references. Extracts API Gateway routes from `aws_api_gateway_resource` and `aws_api_gateway_method` blocks.
  - **Pulumi**: detects via `Pulumi.yaml` or `@pulumi/*` in dependencies. Resolves resource property references and component class references. Extracts API Gateway routes from route object patterns.
  - **CloudFormation**: detects raw CloudFormation templates (non-SAM) via `AWSTemplateFormatVersion`. Extracts resources (with logical IDs and types), parameters, and outputs. Resolves `!Ref`/`!GetAtt` cross-references.
  - **Kubernetes / Helm**: detects via `Chart.yaml` or K8s manifest directories. Extracts Deployments, Services, ConfigMaps, Ingress, and other resources as typed nodes. Extracts Ingress paths as routes and Service ports.
  - **Docker Compose**: detects via `docker-compose.yml` or `compose.yaml`. Extracts services (as components), networks, volumes, and exposed port mappings.
  - **Ansible**: detects via `ansible.cfg`, playbook files, or standard role directory structure. Extracts plays, tasks, handlers, roles, and variables from the Ansible project structure.
  - **Angular**: detects via `angular.json` or `@angular/core` in dependencies. Resolves services, components, modules, guards, pipes, directives, and interceptors using Angular's naming conventions. Extracts routes from routing modules.
  - **AWS Amplify Gen 2**: detects via `amplify/backend.ts` or `@aws-amplify/backend` in dependencies. Extracts data models from `a.model()`, functions from `defineFunction()`, custom queries/mutations as routes, and resource definitions (`defineAuth`, `defineStorage`, `defineData`). Resolves function handler entry points to actual code.
- **4 new architecture layer detectors:**
  - **Scala**: Play controllers/models/views, SBT services/repositories, Akka actors, Slick persistence.
  - **Vue / Nuxt**: pages, components, composables, stores, server/api, layouts, plugins.
  - **Solidity**: contracts (service), interfaces (api), libraries (shared), storage/migrations (data), mocks.
  - **OCaml**: bin (api), domain/service, db/repo (data), lib (shared). Dune-aware patterns.
- **3 new manifest parsers:**
  - **SBT** (`build.sbt`): extracts project name, version, library dependencies, and multi-module sub-project detection.
  - **OCaml** (`dune-project`, `.opam`): extracts project name, version, dependencies, and discovers sub-libraries via `dune` files.
  - **Elm** (`elm.json`): handles both application and package types, extracts direct dependencies.
- **Language-specific AST node mappings**: added `getLanguageSpecificKind` entries for all 9 new code languages (Scala `object_definition`/`val_definition`/`type_definition`, Lua `local_function`/`local_variable_declaration`, Zig `VarDecl`/`ContainerDecl`, Bash `variable_assignment`, OCaml `let_binding`/`type_binding`/`module_binding`, Elm `function_declaration_left`/`type_alias_declaration`, Solidity `contract_declaration`/`event_definition`/`modifier_definition`/`state_variable_declaration`, Objective-C `class_interface`/`class_implementation`/`protocol_declaration`/`method_declaration`/`property_declaration`).
- **Generic KIND_MAP additions**: `trait_definition` (Scala), `struct_definition` (Zig), `module_definition` (OCaml) added to the shared node type map.
- **Manifest skip directories**: `_build`, `_opam`, `elm-stuff`, `zig-cache`, `zig-out` added to the directory exclusion list during manifest scanning.
- **Expanded test file detection**: `getAffectedTests` default pattern now covers all languages: `*_test.*` (Go, Python, Zig, Lua, OCaml, Elixir), `*Test.*` (Java, Scala), `*Spec.*` (Scala, Ruby), `**/test/**`, `**/spec/**`, `**/src/test/**`, `*.t.sol` (Foundry), `*.bats` (Bash).
- **Hook file patterns**: `kirograph install` now generates hooks that trigger for all supported languages including `.scala`, `.lua`, `.zig`, `.sh`, `.ml`, `.elm`, `.sol`, `.vue`, `.m`, `.yaml`, `.yml`, `.tf`, `.css`, `.scss`, `.html`.

---

## [0.12.2] - 2026-05-16: Documentation Site & npm

### Added

- **GitHub Pages documentation site**: full static site in `docs/` with home, docs, MCP tools reference, CLI reference, and changelog pages. Dark theme, responsive layout, left/right sidebars with scroll-spy navigation.
- **npm publication**: package published as `kirograph` on npm. Install globally with `npm install -g kirograph`.
- **`npm run docs` script**: serves the documentation site locally via `npx serve docs` for development preview.

### Changed

- README images now use absolute URLs (`raw.githubusercontent.com`) instead of relative paths, fixing broken images on npmjs.com.

---

## [0.12.1] - 2026-05-14: Sync Progress & Stability

### Added

- **`sync --progress`**: new verbose per-file progress flag. Prints each file as it is parsed (`parse  [i/total]  path/to/file.ts`), shows exclude-cleanup removals with a distinct `exclude` prefix, and prints all errors inline with full detail instead of a suppressed count.
- **Exclude rule cleanup on sync**: `kirograph sync` now removes already-indexed files that match newly added exclude patterns (e.g. `**/.vite/**`). Previously those files stayed in the index until a full `--force` re-index. The cleanup runs at the start of every sync, before processing changed files.
- **MCP sync awareness in `kirograph_status`**: the `kirograph_status` tool now surfaces sync state. When pending unindexed files exceed a configurable threshold it warns: *"Index may be incomplete: N files pending sync. Sync is running in background. Would you like to wait before proceeding?"* This gives the agent the ability to pause rather than silently working with a stale index.
- **`syncWarningThreshold` config field**: controls the pending-file count above which `kirograph_status` emits the staleness warning. Default `10`. Set to `0` to disable.
- **Sync state in `kirograph status` CLI**: the status command now shows a `Sync` section with idle/running state and pending file count, with a yellow warning when the count exceeds the threshold.
- **`LockManager.isLocked()`**: exposes whether a sync/index is currently running in another process, used by both the MCP tool and CLI status command.
- **`KiroGraph.getPendingSyncCount()`**: returns the number of files that have changed on disk but are not yet reflected in the index. Uses `git status` first, falls back to a filesystem diff against the indexed set.
- **Large-codebase pre-flight warning**: when embeddable node count exceeds 100K, a yellow warning is printed before the embedding phase starts, advising the user to disable embeddings or use a lighter model.
- **Paginated `embedAll`**: the embedding phase now streams nodes in pages of 2,000 instead of loading all nodes into memory at once. Critical for large codebases (100K+ symbols) where a single `getAllNodes()` call could exhaust the Node.js heap or WASM linear memory.
- **`getEmbeddableNodesPaged()` and `countEmbeddableNodes()`**: new paginated DB queries for memory-efficient embedding.

### Fixed

- **WASM parser poisoning on large codebases**: when a tree-sitter WASM parser aborts (e.g. due to memory pressure), the language is now tracked as "poisoned" and remaining files of that language are skipped until `clearParserCache()` + `initGrammars()` succeeds. Previously, every subsequent file of the same language would instantly re-abort, producing hundreds of `Aborted()` messages and wasting time.
- `config-prompt.ts`: `cavemanMode` was missing from the initial `ConfigPatch` object literal, causing a TypeScript error. Default is now `'off'` (overwritten later in the prompt flow).
- `config-prompt.ts`: `CavemanMode` type was used but never defined or imported; added local type alias.

---

## [0.12.0] - 2026-05-09: Elixir & Phoenix

### Added

- **Elixir language support**: `.ex` and `.exs` files are now indexed using the `tree-sitter-elixir` grammar (already included in `tree-sitter-wasms`). Extracts modules (`defmodule`), functions (`def`, `defp`), macros (`defmacro`, `defmacrop`), protocols (`defprotocol`), implementations (`defimpl`), and structs (`defstruct`). `defp` and `defmacrop` are marked private. `alias`, `use`, `import`, and `require` are extracted as import edges.
- **Phoenix framework detection**: auto-detected via `mix.exs` containing `:phoenix`. Resolves `Controller`, `LiveView`, and `Channel` module references by convention. Extracts HTTP routes (`get`, `post`, `put`, `patch`, `delete`), `resources`, and `live` routes from `router.ex` as `route` nodes.
- **Elixir architecture layer detection**: Phoenix-aware glob patterns for all five layers: `api` (controllers, channels, router, plugs), `service` (contexts, workers, jobs), `data` (schemas, repo, migrations), `ui` (LiveView, components, views, templates), `shared` (helpers, lib, config, mailers).
- Auto-sync hooks now fire for `.ex` and `.exs` files.

### Fixed

- **Multi-language call edge extraction**: `walkForCalls` previously only recognised `call_expression` (JS/TS/Go/Rust/…). C# (`invocation_expression`), Java (`method_invocation`), Python (`call`), Ruby (`call`), and PHP (`function_call_expression`) produced zero call edges, causing empty `kirograph_callers`, `kirograph_callees`, and `kirograph_hotspots` results. All missing call node types are now handled with per-language name extraction using tree-sitter field lookups.
- **Inheritance edge extraction for C# and Java**: `walkTree` now scans `base_list` (C# class/interface declarations) and `superclass`/`super_interfaces`/`extends_interfaces` (Java) to emit `extends` and `implements` edges. This restores `kirograph_type_hierarchy` results for C# and Java projects.
- **Namespace/package import resolution**: `_resolveImportPath` previously returned `null` for any import that didn't start with `.`. Java package imports (`import com.example.Foo`) now resolve via exact qualifiedName lookup, then name+namespace-prefix match. C# namespace imports (`using MyApp.Services`) resolve via a new namespace prefix cache (built from qualifiedNames at warm-cache time) and namespace node lookup. Wildcard imports (`import com.example.*`) resolve to any type in the namespace.

---

## [0.11.0] - 2026-04-20: Interactive Graph Dashboard

### Added

- `kirograph export` is now available to render a full interactive graph dashboard.
- **Search**: live symbol search; matching nodes are highlighted, non-matching ones dim; viewport fits to results
- **Two-click path**: click any two nodes to instantly find and highlight the shortest path between them, with detail cards for both endpoints
- **Zoom to node**: clicking a node zooms in so its label is always readable
- **Cluster view**: group nodes by directory; click the cluster to expand it back to the full graph
- **Minimap**: always-visible overview of the full graph; click to pan
- **Right-click menu**: focus neighbors, start a path, copy ID or file path, highlight all nodes of the same kind
- **Heat map**: color nodes by how recently their file was modified, to spot the most active areas of the codebase
- **Analytics charts**: bar chart of the most connected symbols, donut chart of node distribution by kind, degree distribution curve

### Fixed

- FTS5 query sanitizer now strips commas: task strings with commas (e.g. `kirograph_context`) previously caused `fts5: syntax error near ","`
- `kirograph path` resolves to real symbol kinds (class, function, method…) before falling back to import/file nodes
- `findPath` BFS is now undirected: traverses edges in both directions

---

## [0.10.0] - 2026-04-18: Hotspots, Snapshots & Dead Code

### Added

- `kirograph_hotspots` MCP tool: finds the most-connected symbols by total edge degree (in + out, excluding `contains`); rendered with an inline bar chart showing in/out breakdown
- `kirograph_surprising` MCP tool: finds non-obvious cross-file connections scored by path distance × edge-kind weight (`calls=1.0`, `references=0.8`, `type_of=0.7`, etc.)
- `kirograph_diff` MCP tool: compares the current graph against a saved snapshot; shows added/removed symbols and edges
- `kirograph hotspots` CLI command: table output with proportional bar chart; `--limit`, `--format json`
- `kirograph surprising` CLI command: ranked list of unexpected cross-module links; `--limit`, `--format json`
- `kirograph snapshot save|list|diff` CLI commands: save lightweight graph snapshots to `.kirograph/snapshots/`, list them, and diff current graph vs any snapshot; `--format full|json`
- `kirograph dead-code` CLI command: groups unexported unreferenced symbols by file; `--limit`, `--format json`; achieves CLI parity with `kirograph_dead_code` MCP tool
- `kirograph path <from> <to>` CLI command: finds shortest path between two symbols via undirected BFS; shows resolved nodes and hop chain; `--format json`; achieves CLI parity with `kirograph_path` MCP tool
- `SnapshotManager` in `src/core/snapshot.ts`: save/load/diff logic; diffs computed as O(n) set operations on node ID and edge tuple sets
- `findHotspots()` and `findSurprisingConnections()` on `GraphDatabase`; `getAllEdges()` for snapshot capture

### Changed

- Help output reorganised into six named groups (🔧 Workspace Setup, 📦 Indexing, 🔍 Search & Exploration, 📊 Graph Insights, 🏛️ Architecture Analysis, ⚙️ Agent & Configuration) with consistent cross-group alignment
- `kirograph caveman` rendered in brown with 🪨 prefix and attribution line: _Inspired by Caveman: original idea by github.com/JuliusBrussee/caveman_
- `findPath` BFS changed from directed-only to undirected: now traverses edges in both directions, finding connections across the full graph not just directed call chains
- `path` command prefers real symbol kinds (function, class, method, etc.) over import/file nodes when resolving search results

### Fixed

- FTS5 query sanitizer now strips commas: long natural-language task descriptions containing commas (e.g. in `kirograph_context`) previously caused `fts5: syntax error near ","` errors

---

## [0.9.0] - 2026-04-16: Caveman Mode

### Added

- Caveman mode: agent communication style compression, inspired by [caveman](https://github.com/JuliusBrussee/caveman) by JuliusBrussee
- `cavemanMode` config field (`off` | `lite` | `full` | `ultra`); default `off`
- `kirograph caveman [mode]` command: reads or sets the mode; regenerates steering file and CLI agent config immediately
- Four compression levels: `lite` (compact, no filler, full sentences), `full` (fragments, no articles), `ultra` (maximum compression, abbreviations, `→` for causality)
- Rules injected into `.kiro/steering/kirograph.md` (IDE, `inclusion: always`) and inlined into `.kiro/agents/kirograph.json` prompt (kiro-cli): no extra hook calls
- `kirograph install` interactive arrow-key prompt for caveman mode selection

### Changed

- Caveman rules no longer use a dedicated hook file (`kirograph-caveman.json`): the steering file's `inclusion: always` makes injection hooks unnecessary for both IDE and CLI

---

## [0.8.0] - 2026-04-14: esbuild Migration

### Added

- `esbuild` + `tsx` replace `tsc` as the build pipeline: ~400ms builds vs ~5-10s
- `npm run dev` watch mode with incremental rebuilds
- `npm run typecheck` for type-only validation (`tsc --noEmit`), decoupled from the build

### Changed

- `scripts/build.ts` (TypeScript, executed via `tsx`) replaces the old `tsc && node scripts/copy-assets.js && chmod +x` chain
- Asset copy (schema.sql, wasm files) and bin chmod are now part of the build script
- `scripts/copy-assets.js` removed
- `postinstall` script removed: embedding models are downloaded lazily on first use, making the pre-download unnecessary
- Embedding model progress bar shown only during `kg install`, not on every command
- Model download progress aggregated into a single global bar (`X / Y MB`) instead of per-file
- Noisy `@huggingface/transformers` internal warnings suppressed during model download

### Fixed

- Dynamic `import()` of relative modules rewritten to `Promise.resolve().then(() => require())` at build time, fixing the double-default CJS/ESM wrapping issue
- Model cache detection updated for `@huggingface/transformers` v3 directory layout (`org/model` instead of `org--model`), preventing re-download on every command

---

## [0.7.0] - 2026-04-14: Embedding Model Selection

### Added

- Configurable embedding model selection: `kirograph install` now presents an arrow-key menu with four curated models plus a custom option
- `embeddingDim` config field; all vector engine constructors use it instead of a hardcoded `768`
- `VectorManager.initialize()` runs a post-load dimension check: if the model's actual output shape differs from `embeddingDim`, a warning is logged and the runtime value is corrected automatically
- Curated model presets: `nomic-ai/nomic-embed-text-v1.5` (768-dim, ~130 MB, default), `onnx-community/embeddinggemma-300m-ONNX` (768-dim, ~300 MB, Google Gemma-based, multilingual, 2048-token context), `Xenova/all-MiniLM-L6-v2` (384-dim, ~23 MB), `BAAI/bge-base-en-v1.5` (768-dim, ~110 MB), and a free-form custom entry that prompts for model ID and dimension

### Changed

- Migrated from `@xenova/transformers` (v2) to `@huggingface/transformers` (v3), enabling support for modern ONNX models (IR version 10+)
- `typesense` moved from `dependencies` to `optionalDependencies`, consistent with all other engine packages

### Fixed

- Cache-hit detection in `postinstall.js` was `replace('/', '/')`: a no-op; now correctly uses `replace('/', '--')`

### Security

- Added `axios` override (`^1.8.3`) to patch two critical CVEs in typesense's transitive dependency: [GHSA-3p68-rc4w-qgx5](https://github.com/advisories/GHSA-3p68-rc4w-qgx5) and [GHSA-fvcv-3m26-pcqx](https://github.com/advisories/GHSA-fvcv-3m26-pcqx)

---

## [0.6.0] - 2026-04-13: Architecture Analysis

### Added

- `enableArchitecture` config field (default `false`) and opt-in `architectureLayers` override map
- Package detection via two strategies: manifest-based (parses `package.json`, `go.mod`, `Cargo.toml`, `pyproject.toml`/`setup.py`/`setup.cfg`, `pom.xml`, `build.gradle`/`build.gradle.kts`, `.csproj`) and directory fallback when a root manifest covers the whole repo
- Layer detection with per-language glob patterns for `api`, `service`, `data`, `ui`, and `shared` tiers; detectors for TypeScript/JS, Python, Go, Java, Ruby, Rust, and C#
- Package dependency rollup derived from existing `imports` edges: no re-parsing required
- Coupling metrics per package: afferent Ca, efferent Ce, instability `Ce / (Ca + Ce)`
- Seven new `arch_*` tables in `kirograph.db`; zero overhead when `enableArchitecture` is `false`
- MCP tools: `kirograph_architecture`, `kirograph_coupling`, `kirograph_package`
- CLI commands: `kirograph architecture`, `kirograph coupling`, `kirograph package`
- `kirograph install` prompts to enable architecture analysis
- Steering file and CLI agent config updated to teach Kiro when and how to use the architecture tools

---

## [0.5.0] - 2026-04-10: CLI Agent

### Added

- `kirograph install` writes `.kiro/agents/kirograph.json`: a workspace custom agent with the MCP server wired up, steering instructions inlined as the system prompt, and sync hooks at `agentSpawn`, `userPromptSubmit`, and `stop`
- Support for `kiro-cli --agent kirograph` and the `/agent swap kirograph` in-session command
- CLI sync strategy for kiro-cli: `kirograph sync-if-dirty --quiet` at session boundaries (the CLI has no file-watch events)

---

## [0.4.0] - 2026-04-01: Guided Installer

### Added

- Interactive guided installer (`kirograph install`) that wires up a Kiro workspace in one command
- Installer writes `.kiro/settings/mcp.json`, `.kiro/hooks/*.json`, `.kiro/steering/kirograph.md`, and `.kiro/agents/kirograph.json`
- Interactive prompts for all config options: embeddings on/off, embedding model, semantic engine, Typesense/Qdrant dashboard opt-in, docstring extraction, call-site tracking, and architecture analysis
- Auto-installs optional npm dependencies for the chosen engine
- Optional immediate project initialisation and indexing after configuration
- Opens Typesense or Qdrant dashboard post-index when opted in

### Fixed

- Ctrl+C shutdown crash after the Typesense dashboard starts: replaced `process.exit(0)` in the SIGINT handler with a graceful HTTP server close, eliminating a native addon mutex race condition

---

## [0.3.5] - 2026-04-07: Typesense Engine

### Added

- `typesense` engine: ANN search via auto-downloaded Typesense binary (~37 MB, cached at `~/.kirograph/bin/`); persistent daemon; local dashboard UI; requires `typesense`

---

## [0.3.4] - 2026-04-07: Qdrant Engine

### Added

- `qdrant` engine: ANN search via Qdrant embedded binary (HNSW, cosine); managed child process with a persistent daemon between commands; built-in Web UI dashboard (`kirograph dashboard start`); requires `qdrant-local`

---

## [0.3.3] - 2026-04-06: LanceDB Engine

### Added

- `lancedb` engine: ANN cosine search via Apache Lance columnar format; pure JS (`@lancedb/lancedb`); data stored in `.kirograph/lancedb/`

---

## [0.3.2] - 2026-04-01: PGlite Engine

### Added

- `pglite` engine: hybrid search via WASM-compiled PostgreSQL + `pgvector`; exact vector results; single dependency (`@electric-sql/pglite`), zero native binaries

---

## [0.3.1] - 2026-03-31: Orama Engine

### Added

- `orama` engine: hybrid full-text + vector search via `@orama/orama`; pure JS, no native dependencies; index persisted to `.kirograph/orama.json`

---

## [0.3.0] - 2026-03-31: Pluggable Vector Engines

### Added

- `sqlite-vec` engine: ANN index stored in `.kirograph/vec.db`; sub-linear search time; requires `better-sqlite3` + `sqlite-vec` (native compiled)
- `semanticEngine` config field accepting `cosine | sqlite-vec | orama | pglite | lancedb | qdrant | typesense`
- Each engine is an optional dependency: only installed when chosen; absent packages fall back silently to `cosine`

### Changed

- `useVecIndex` boolean is now a deprecated alias for `semanticEngine: 'sqlite-vec'`; existing configs continue to work

---

## [0.2.0] - 2026-03-30: MCP Server & Hooks

### Added

- MCP server (`kirograph serve --mcp`) registered in `.kiro/settings/mcp.json` with all tools auto-approved
- Four IDE hooks to keep the index fresh automatically: `fileEdited` → `kirograph mark-dirty`, `fileCreated` → `kirograph mark-dirty`, `fileDeleted` → `kirograph sync-if-dirty`, `agentStop` → `kirograph sync-if-dirty --quiet`
- Steering file `.kiro/steering/kirograph.md` that teaches the IDE agent to prefer graph tools over file scanning
- `LockManager` and dirty-marker system: changes are batched and synced at agent idle with no overhead during active editing

---

## [0.1.0] - 2026-03-27: Initial Release

### Added

- Initial port of [CodeGraph](https://github.com/colbymchenry/codegraph) to Kiro's MCP and hooks system
- Storage layer rebuilt with `node-sqlite3-wasm` (pure WASM SQLite, no native compilation) replacing `better-sqlite3`
- Cache directory at `~/.kirograph/`
- MCP server wired to Kiro's `.kiro/settings/mcp.json` format
- Hooks wired to Kiro's `.kiro/hooks/` format
- `@xenova/transformers` for local embedding model inference
- Cosine similarity as the default semantic engine: no extra dependencies
- Full tree-sitter AST extraction pipeline: 17 languages, 24 node kinds, 12 edge kinds
- MCP tools: `kirograph_context`, `kirograph_search`, `kirograph_callers`, `kirograph_callees`, `kirograph_impact`, `kirograph_node`, `kirograph_type_hierarchy`, `kirograph_path`, `kirograph_dead_code`, `kirograph_circular_deps`, `kirograph_files`, `kirograph_status`
- CLI: `kirograph index`, `kirograph sync`, `kirograph query`, `kirograph context`, `kirograph files`, `kirograph affected`, `kirograph status`, `kirograph unlock`

[0.13.1]: https://github.com/davide-desio-eleva/kirograph/compare/v0.13.0...v0.13.1
[0.13.0]: https://github.com/davide-desio-eleva/kirograph/compare/v0.12.2...v0.13.0
[0.12.2]: https://github.com/davide-desio-eleva/kirograph/compare/v0.12.1...v0.12.2
[0.12.1]: https://github.com/davide-desio-eleva/kirograph/compare/v0.12.0...v0.12.1
[0.10.0]: https://github.com/davide-desio-eleva/kirograph/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/davide-desio-eleva/kirograph/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/davide-desio-eleva/kirograph/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/davide-desio-eleva/kirograph/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/davide-desio-eleva/kirograph/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/davide-desio-eleva/kirograph/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/davide-desio-eleva/kirograph/compare/v0.3.5...v0.4.0
[0.3.5]: https://github.com/davide-desio-eleva/kirograph/compare/v0.3.4...v0.3.5
[0.3.4]: https://github.com/davide-desio-eleva/kirograph/compare/v0.3.3...v0.3.4
[0.3.3]: https://github.com/davide-desio-eleva/kirograph/compare/v0.3.2...v0.3.3
[0.3.2]: https://github.com/davide-desio-eleva/kirograph/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/davide-desio-eleva/kirograph/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/davide-desio-eleva/kirograph/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/davide-desio-eleva/kirograph/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/davide-desio-eleva/kirograph/releases/tag/v0.1.0
