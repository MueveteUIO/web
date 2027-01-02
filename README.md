# Sitio de MuéveteUIO

El sitio de MuéveteUIO: las líneas de Quito, sus paradas, sus horarios y cuánto
cuestan. Astro genera una página por línea; Caddy las sirve. Casi sin
JavaScript: el buscador y el estado en vivo.

## Empezar

```bash
npm ci
npm run dev
npm run check && npm run build && npm test
```

Como en producción, con la API en el puerto 8000:

```bash
docker build -t web . && docker run --rm -p 8080:8080 \
  -e API_ORIGIN=http://host.docker.internal:8000 web
scripts/smoke http://localhost:8080
```

| Variable | Cuándo | Para qué |
| --- | --- | --- |
| `SITE_URL` | Al construir | La dirección pública: enlaces canónicos, mapa del sitio y tarjeta para compartir. |
| `API_ORIGIN` | Al arrancar | De dónde sale «está pasando». Sin ella, la página no lo muestra. |
| `MUEVETE_ENVIRONMENT` | Al arrancar | Solo con `prod` se deja indexar. |

## Reglas

- **Los datos vienen de `database`.** `scripts/sync_network` los copia; aquí no
  se corrige una ruta ni una tarifa.
- **`data/universities.json` lo calcula la app**, con su mismo motor de rutas:
  `tool/universities` en `mobile`. Hay que repetirlo cuando cambia la red; un
  test avisa si quedó viejo.
- **Lo que no está confirmado lo dice.** Los tests lo exigen en cada página.
- **`public/mapa` es el mapa de la app**: calles, relieve, letras y estilos. Lo copia
  `tool/web_map` en `mobile`, y hay que repetirlo cuando cambia el mapa o su estilo.
- **Nada de otros servidores**: ni fuentes, ni métricas, ni mapas. La política de
  contenido lo bloquea.
- **La marca es la de la app**: `docs/brand` y `DESIGN.md` del repositorio
  `mobile`.

## Licencia

© 2026 MuéveteUIO (github.com/Squierdan). Todos los derechos reservados. Los
datos de la red derivan de OpenStreetMap (ODbL 1.0) y las tipografías son OFL.
