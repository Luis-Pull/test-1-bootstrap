# Cómo contribuir

## 1. Prepara tu clon

Una vez por clon, antes de tu primer commit.

El script `bin/contributor-setup` instala lo que tu computadora no tiene y prepara el clon. Funciona en macOS y en Ubuntu 24.04 o 26.04. **En Windows, usa WSL**: en PowerShell ejecuta `wsl --install -d Ubuntu-24.04`, abre Ubuntu, clona el repositorio dentro de Ubuntu y sigue estos pasos ahí.

1. Usa en Git tu nombre y un correo de tu cuenta de GitHub:

   ```sh
   git config --global user.name "<tu nombre>"
   git config --global user.email "<un correo de tu cuenta de GitHub>"
   ```

2. Si no tienes la llave SSH `~/.ssh/id_ed25519.pub`, créala:

   ```sh
   ssh-keygen -t ed25519
   ```

3. Prepara el clon, en una terminal:

   ```sh
   bin/contributor-setup
   ```

El script lee del repositorio lo que necesita, y revisa qué falta en tu computadora:

| Qué | Cuándo |
|---|---|
| Git 2.34 o posterior, la GitHub CLI y gitleaks 8.19 o posterior | Siempre |
| PHP, de la versión del archivo `.php-version` | Si el repositorio tiene ese archivo |
| Composer | Si el repositorio tiene `composer.json` |
| Node y npm | Si el repositorio tiene `package.json` |
| Postgres, de la versión del archivo `.postgres-version` | Si el repositorio tiene ese archivo |

- **Antes de instalar, muestra la lista y pregunta.** No instala nada hasta que respondes `y`. Lee los avisos (`warning`) antes de responder.
- En macOS instala con Homebrew, y si no tienes Homebrew, lo instala primero: su instalador pide la contraseña de tu computadora. En Ubuntu instala con `apt`, y `sudo` pide tu contraseña.
- Si la GitHub CLI no tiene sesión, el script la inicia: sigue lo que dice en pantalla.
- **PHP de otra versión.** Si tu comando `php` es de Homebrew o de `apt`, el script instala la versión del repositorio y la deja como el comando `php`: tus otros proyectos pasan a correr con ella. Si tu PHP lo instaló otra herramienta, como Herd, el script no lo toca: cambia la versión con esa herramienta y ejecuta el script de nuevo.
- **Postgres de otra versión.** El script detiene el servidor que tengas y arranca el de la versión del repositorio. Las bases de datos del servidor anterior quedan en sus archivos, pero ningún servidor las sirve: tus otros proyectos que las usen dejan de conectar, y nada se copia a la nueva versión. En macOS solo detiene un servidor que arrancó Homebrew: si es otro, como Postgres.app, el script se detiene y lo dice.

Después deja la aplicación lista para correr en el clon:

| Qué | Cuándo |
|---|---|
| Instala los paquetes de PHP (`composer install`) | Si el repositorio tiene `composer.json` |
| Crea tu archivo `.env`, desde `.env.example` | Si el clon no tiene `.env` |
| Crea la llave de la aplicación (`APP_KEY`) | Si el repositorio tiene `artisan` y tu `.env` no tiene llave |
| Crea la base de datos de desarrollo, la `DB_DATABASE` de tu `.env`, y corre las migraciones | Si el repositorio tiene `artisan` y esa base de datos está en tu computadora |
| Instala los paquetes de Node y construye el front end (`npm run build`) | Si el repositorio tiene `package.json` |

El script nunca reemplaza un `.env` ni una llave que el clon ya tiene, así que puedes ejecutarlo de nuevo cuando quieras: por ejemplo, después de un `git pull` que trae paquetes o migraciones nuevas.

Si el script se detiene, muestra qué falta o qué comando ejecutar: hazlo y ejecuta el script de nuevo. Terminó cuando dice `This clone is ready to contribute.` Después de esa línea muestra el comando que levanta la aplicación, si el repositorio tiene uno: `composer run dev`, o `npm run dev`.

Para firmar con otra llave: `bin/contributor-setup ~/.ssh/otra.pub`. Sin una terminal, el script no pregunta y no instala: `bin/contributor-setup --yes` responde que sí por adelantado.

### Postgres

Solo si el repositorio tiene el archivo `.postgres-version`. Ese archivo tiene la versión mayor de Postgres del repositorio, como `18`, y los tests corren en esa versión: en tu computadora y en el check del pull request.

Un servidor de esa versión debe escuchar en tu computadora, en el puerto 5432. No uses Docker. `bin/contributor-setup` lo instala y lo arranca si falta, y crea en él la base de datos `testing` y la de desarrollo de tu `.env`. Habla siempre con el servidor de tu computadora: ignora las variables `PGHOST`, `PGHOSTADDR`, `PGPORT` y `PGSERVICE` de tu terminal.

- **En Ubuntu**, el script crea en Postgres un rol con tu nombre de usuario y la contraseña `postgres`, si no existe. Tu `.env` debe tener `DB_USERNAME=<tu usuario>` y `DB_PASSWORD=postgres`. Es una contraseña de desarrollo, solo para tu computadora.
- Los tests corren en la base de datos `testing`, nunca en la de desarrollo. El host, el usuario y la contraseña son los de tu archivo `.env`.
- `DB_USERNAME` debe ser un rol que exista en tu Postgres: el `root` de `.env.example` no existe en uno recién instalado. Cuando el script crea tu `.env`, pone ese rol por ti. Si el clon ya tenía un `.env`, el script no lo cambia: pon en él el rol que `bin/contributor-setup` muestra, que con Homebrew es tu usuario de la computadora (`whoami`), con `DB_PASSWORD` vacío. `.env.example` no se cambia por esto.
- Las migraciones solo corren en una base de datos de tu computadora: un archivo de SQLite, o Postgres en `127.0.0.1`, puerto 5432. Si tu `.env` apunta a otro servidor, el script lo avisa y no corre nada ahí.
- No exportes `DB_DATABASE` en tu terminal: una variable exportada gana sobre el archivo `.env` y sobre `phpunit.xml`, y los tests correrían en esa base de datos, y borrarían sus datos.
- El check del pull request arranca la misma versión de Postgres y corre los tests en ella.
- La versión se cambia con un pull request que cambia `.postgres-version`. Cuando cambie, ejecuta `bin/contributor-setup` de nuevo: instala la nueva versión y detiene la anterior.

## 2. Flujo de trabajo diario

1. Crea una rama desde la rama principal:

   ```sh
   git fetch origin
   git switch -c <tu-rama> origin/main
   ```

2. Haz tus commits y sube la rama:

   ```sh
   git push -u origin <tu-rama>
   ```

   Si trabajas con un asistente de IA, pídele antes que revise tus cambios: las reglas de este repositorio para un asistente están en `AGENTS.md`.

3. Abre un pull request en GitHub. Si el trabajo no está listo, ábrelo como borrador.
   - Título: `tipo: descripción`, como `feat: agregar la página de inicio de sesión`. Los tipos están en [Título del pull request](#título-del-pull-request).
   - Descripción: completa las secciones What, Why y How it was tested.
4. Espera los checks `Protected files`, `Pull request title` y `Secret detection`, y el de la tecnología del repositorio: `Laravel`, `Vue`, `Go` o `Rust`. Si uno falla, sigue [Si algo falla](#si-algo-falla).
5. Espera la revisión con IA, que empieza cuando pasan todos los checks: es un comentario del pull request. Corrige los hallazgos de severidad crítica, alta o media y sube el commit: se revisa de nuevo. Los de severidad baja no bloquean.
6. Un admin revisa el pull request y lo mergea.

### Título del pull request

Formato: `tipo: descripción` o `tipo(scope): descripción`.

| Tipo | Para |
|---|---|
| `feat` | Una funcionalidad nueva |
| `fix` | La corrección de un defecto |
| `docs` | Solo documentación |
| `refactor` | Un cambio de código que no cambia el comportamiento |
| `perf` | Una mejora de rendimiento |
| `test` | Solo tests |
| `style` | El formato del código |
| `build`, `ci`, `chore` | La compilación, los workflows y el resto del mantenimiento |
| `revert` | Deshacer otro cambio |

- El scope es opcional. Solo lleva minúsculas sin acentos, dígitos, `.`, `-`, `_` y `/`: `fix(login): aceptar un correo con signo más`.
- Un `!` antes de los dos puntos marca un cambio incompatible: `feat!: quitar la API anterior`.

## Si algo falla

### El check `Pull request title`

Edita el título del pull request. El check corre de nuevo solo.

### El check de la tecnología

Abre el detalle del check para ver el paso que falló, ejecuta lo mismo en tu computadora, corrige y sube el commit.

| Check | En tu computadora |
|---|---|
| `Laravel` | `vendor/bin/pint` corrige el estilo; `vendor/bin/phpstan analyse`, si el repositorio lo usa; `npm run build`; `php artisan test`, que necesita [Postgres](#postgres) si el repositorio tiene `.postgres-version` |
| `Vue` | `npm run lint` y `npm run format` corrigen el código; `npm run type-check`; `npm run test:unit`; `npm run build`. Si el lint reporta archivos de `.github/`, pide a un admin que el linter ignore esa carpeta |
| `Go` | `gofmt -w .` corrige el formato; `go vet ./...`; `go build ./...`; `go test ./...` |
| `Rust` | `cargo fmt --all` corrige el formato; `cargo clippy --all-targets -- -D warnings`; `cargo test` |

En un repositorio con el archivo `.postgres-version`, el check `Laravel` arranca esa versión de Postgres y corre los tests en ella. Si los tests fallan solo en el check, comprueba con `bin/contributor-setup` que tu Postgres es de esa versión. Si falla el paso `Find what the repository has`, el archivo `.postgres-version` no tiene solo la versión mayor, como `18`.

### Archivos protegidos

El check `Protected files` falla cuando tu pull request cambia uno de estos archivos, que solo cambia un admin:

- `.github/`
- `.githooks/`
- `.claude/`
- `AGENTS.md` y `CLAUDE.md`
- `.gitleaks.toml` y `.gitleaksignore`
- `bin/contributor-setup`

Saca esos archivos del pull request y pide el cambio a un admin.

Si una herramienta los cambia en tu computadora, como Laravel Boost cuando actualiza sus guías en `AGENTS.md` y `CLAUDE.md`, no subas ese cambio: `git restore AGENTS.md CLAUDE.md`.

### Si se encuentra un secreto

**En tu computadora**, el hook rechazó el commit: quita el secreto de tus cambios y haz el commit de nuevo.

**En el pull request**, falla el check `Secret detection`. Borrar el secreto en un commit posterior no basta:

1. Si el secreto es real, revócalo y genera uno nuevo: ya está expuesto.
2. Quítalo del commit que lo agregó: `git commit --amend` para el último commit, `git rebase -i origin/main` para uno anterior.
3. Sube la rama: `git push --force-with-lease`.

**Si es un falso positivo**, como un valor de ejemplo: agrega el comentario `gitleaks:allow` al final de esa línea, en el commit que la agrega. En un archivo sin comentarios, como JSON, pide a un admin que lo ignore y pásale la línea `Fingerprint` que muestra el hook o el check. Cuando lo mergee, usa el botón "Update branch" del pull request.

### Commits sin verificar

GitHub no mergea un pull request con un commit que no muestra "Verified".

1. Comprueba que `git config user.email` sea un correo de tu cuenta de GitHub.
2. Ejecuta `bin/contributor-setup`.
3. Firma de nuevo los commits de tu rama:

   ```sh
   git fetch origin
   git rebase --force-rebase origin/main
   git push --force-with-lease
   ```

### La revisión con IA

El pull request no se mergea mientras el estado `Pull request review` falle.

- Hallazgos de severidad crítica, alta o media: corrígelos y sube el commit.
- Si no estás de acuerdo con un hallazgo, explica por qué en un comentario que mencione a un admin: solo un admin acepta el resultado.
- Si el comentario dice que la revisión no se completó, o que la IA no revisa el pull request, avisa a un admin.
