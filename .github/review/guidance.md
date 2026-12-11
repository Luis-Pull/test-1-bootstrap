Context of the project: this repository is a Laravel application.

Another check runs its tests, the style of its code (Pint) and its static analysis: do not report what they decide.

Middleware, policies, form requests, scopes and the routes are often in files that are not supplied. When a defect depends on one of them, do not report it as a finding: name the doubt in the summary.

Defects that are common in a Laravel application. Report one only where the supplied code establishes it:

- Input of a request that reaches a model without validation: `$request->all()` or `$request->input()` given to `create`, `update` or `fill`, and a model without `$fillable` that is filled from a request.
- A record that is read or changed by an identifier of the request, with no verification in sight that it belongs to the user.
- SQL that is built with values of a request: `DB::raw`, `whereRaw`, `orderByRaw` and the like, without bindings.
- Output that is not escaped: `{!! !!}` in Blade and `v-html` in Vue, with a value that a user controls.
- A query inside a loop, or a relation that is read for each record of a list without eager loading.
- `env()` outside the folder `config`: it returns null when the configuration is cached.
- A migration that was already merged and is edited, instead of followed by a new one. A migration that loses data, or whose `down` does not undo its `up`.
- Several writes that must all happen, or none, without a transaction.
- Debug code that is left: `dd`, `dump`, `ray`, `var_dump`, and a log that writes a secret or personal data.
- A credential or the URL of an environment written in the code, instead of read from the configuration.

A change of behavior without a test that covers it is of low severity.
