# NutriLens — Contador de Calorías, Macros y Progreso con Gemini IA

Aplicación web instalable (**PWA**) diseñada para teléfonos móviles (Android e iOS) y escritorio, construida con **Next.js 15 (App Router + TypeScript)**, **Bootstrap 5**, **Supabase** y la **API de Gemini (`@google/genai`)**.

## Funcionalidades

- **Escáner de comida con IA**: Toma una foto desde tu teléfono o súbela desde tu galería (compresión iterativa en navegador `<= 1.8 MB`), agrega contexto opcional (ej. aceite o cantidades exactas) y recibe un desglose alimento por alimento con gramos, calorías, proteínas, carbohidratos y grasas, editable con recálculo proporcional antes de guardar.
- **Dashboard diario**: Tira semanal interactiva, barra de energía diaria, desglose de macronutrientes y comidas registradas (*Desayuno, Almuerzo, Cena, Pre-entreno, Post-entreno, Snack*).
- **Hidratación y peso corporal**: Registro rápido de agua y seguimiento de peso con gráficas SVG.
- **Historial mensual**: Navegación por calendario con carga bajo demanda de fotos firmadas.
- **Calculadora de metas (Mifflin-St Jeor)**: Calcula calorías y macros según edad, sexo, altura, peso, actividad física y objetivo (*definir, mantener o volumen*), con ajuste manual validado.
- **PWA instalable y tema adaptable**: Funciona desde la pantalla de inicio del teléfono con pantalla de respaldo *offline* y soporte para tema automático/oscuro/claro.
- **Seguridad y resiliencia para producción**: RLS estricto en todas las tablas, guardado transaccional mediante RPC (`create_meal_with_items`), control de cuotas por minuto y por día (`consume_ai_analysis_quota`), validación de *magic bytes* de imagen y cabeceras HTTP de seguridad (CSP, `nosniff`, `DENY`).

## Estructura de Base de Datos (`supabase/esquema.sql`)

El esquema SQL crea y protege con RLS las siguientes tablas y recursos en español:

- `public.perfiles`: Metas diarias y datos antropométricos (con *trigger* automático `on_auth_user_created` sobre `auth.users`).
- `public.comidas`: Cabecera de cada plato registrado y ruta de foto en Storage.
- `public.alimentos_comida`: Desglose individual de ingredientes por comida (`ON DELETE CASCADE`).
- `public.registros_agua`: Registros diarios de hidratación en mililitros.
- `public.registros_peso`: Evolución de peso corporal (`UNIQUE (user_id, logged_date)`).
- `public.cuotas_analisis_ia`: Control de tasa y cuota diaria por usuario para `/api/analyze-meal`.
- **Funciones RPC**: `public.create_meal_with_items` (inserción atómica de comida + ingredientes) y `public.consume_ai_analysis_quota` (límite de 6 análisis/minuto y 30/día por usuario).
- **Storage**: Bucket privado `meal-photos` (máximo 2 MB, `image/jpeg`, `image/png`, `image/webp`) restringido por carpeta `auth.uid()`.

## Configuración paso a paso

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar Supabase

1. Crea un proyecto en [Supabase](https://supabase.com/).
2. Abre **SQL Editor** y ejecuta completo el archivo [`supabase/esquema.sql`](./supabase/esquema.sql) (es idempotente; puedes volver a ejecutarlo para aplicar nuevas funciones y políticas).
3. En **Authentication → Providers → Email**, verifica que Email/Contraseña esté habilitado.
4. En **Authentication → URL Configuration**:
   - Configura **Site URL** con tu dominio de producción (ej. `https://tu-app.vercel.app`).
   - En **Redirect URLs**, añade `https://tu-app.vercel.app/auth/callback` (y `http://localhost:3000/auth/callback` para desarrollo).
5. En **Project Settings → API** (o botón **Connect**), copia la URL del proyecto y la **Publishable Key** (`sb_publishable_...` o `anon` key).

### 3. Obtener tu API Key de Gemini

1. Ingresa a [Google AI Studio](https://aistudio.google.com/) y genera una API Key.

### 4. Variables de entorno (`.env.local` y producción)

Copia `.env.local.example` a `.env.local` y completa tus claves:

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_tu_clave_aqui
GEMINI_API_KEY=tu_api_key_de_gemini_aqui
GEMINI_MODEL=gemini-4-hydrogen
```

### 5. Verificación y despliegue en producción (Vercel)

```bash
npm run typecheck
npm run lint
npm run build
```

1. Inicializa un repositorio Git, sube el código a GitHub/GitLab/Bitbucket e impórtalo en **Vercel**.
2. Configura las 4 variables de entorno en **Vercel → Project Settings → Environment Variables**.
3. Ejecuta [`supabase/esquema.sql`](./supabase/esquema.sql) en tu instancia de Supabase de producción antes de abrir el registro de usuarios.
4. Despliega y abre la URL desde Chrome (Android) o Safari (iOS) seleccionando **Instalar aplicación / Añadir a pantalla de inicio**.
