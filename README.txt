IPA MANAGER - INSTRUCȚIUNI

CE FACE
- Importă arhive .ipa (IPA este un format de arhivă ZIP).
- Afișează fișierele din arhivă.
- Permite extragerea individuală și descărcarea fișierelor.
- Încearcă să citească metadatele Info.plist în format XML.
- Procesarea are loc local în browser.

LIMITĂRI
- Nu instalează IPA-uri și nu semnează aplicații.
- Unele arhive ZIP64, criptate sau cu metode de compresie neacceptate nu pot fi citite.
- Info.plist binar nu este interpretat în această versiune.
- Browserul poate limita descărcările multiple.
- Nu încărca arhive din surse în care nu ai încredere.

CUM O TESTEZI PE WINDOWS
1. Dezarhivează ipa-manager.zip.
2. Deschide folderul în VS Code sau folosește un server static local.
3. Pentru instalarea PWA pe telefon, publică folderul pe un host HTTPS (de exemplu GitHub Pages).
   Service Worker și Add to Home Screen necesită HTTPS (sau localhost).
4. Deschide URL-ul HTTPS în Safari pe iPhone.
5. Apasă Share -> Add to Home Screen.

IMPORTANT
Aceasta este o aplicație web progresivă (PWA), nu un IPA nativ. Pe iPhone poate funcționa ca o aplicație adăugată pe ecranul principal, dar nu poate instala alte aplicații iOS.
