# BNDR Project

Kildekoden til [bndr-project.netlify.app](https://bndr-project.netlify.app) – en personlig projektside (dansk/engelsk) med en lille vedligeholdelsesside og en salgsside til en privat filmsamling.

## Indhold

| Mappe | Hvad |
| --- | --- |
| `site/` | Forsiden (`index.html`, `styles.css`, `app.js`) og logoer |
| `site/admin/` | Vedligeholdelsesside med adgangskode: ret tekster, links og logoer for projekterne |
| `site/filmsamling/` | Projektside for filmsamlingen |
| `site/salg/` | Salgsside: film til salg, kurv, DAO-fragt, MobilePay/afhentning, ordreside med forløb og "Jeg søger" (tilbud på ønskelisten) |
| `site/salg/privatliv/` | Privatliv og vilkår |
| `netlify/functions/` | `content`, `login`, `logo` (projektsiden) og `shop` (salgssiden) – gemmer i Netlify Blobs, ingen database |

Salgssiden får sine film fra den selvhostede filmapp (repo: `filmsamling`), som sender listen hertil og henter ordrer herfra med en hemmelig nøgle.

## Miljøvariabler (Netlify → Project configuration → Environment variables, scope "Functions")

| Navn | Hvad |
| --- | --- |
| `ADMIN_PASSWORD` *eller* `ADMIN_PASSWORD_SHA256` | Adgangskoden til `/admin/` – i klartekst eller som SHA-256-aftryk (hex) |
| `SHOP_TOKEN_SHA256` | SHA-256-aftryk af nøglen, som filmappen bruger. Kan senere skiftes fra filmappen (gemmes så i Blobs) |

Ingen adgangskoder, nøgler eller kundedata ligger i koden.

## Udgivelse

```bash
npm install
npx netlify deploy --prod      # publish-mappe: site (se netlify.toml)
```

## Sikkerhed

- Salgssiden har streng Content-Security-Policy og kan ikke indlejres (`netlify.toml`).
- Kunder ser kun deres egen ordre via et hemmeligt link; priser og fragt regnes ud på serveren.
- Ordrer og tilbud slettes automatisk efter 6 måneder; ntfy-beskeder indeholder ingen personoplysninger.
- Højst 2 åbne ordrer pr. e-mail og 3 ordrer / 10 tilbud pr. netværk i døgnet (kun et anonymt døgnaftryk gemmes).
