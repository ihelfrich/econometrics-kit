(function () {
  "use strict";
  var legacyBases = ["/STATAverse/", "/learn/stata/"];
  var oldBase = legacyBases.find(function (base) {
    return location.pathname.startsWith(base);
  });
  if (!oldBase) return;
  var destination = location.pathname
    .slice(oldBase.length)
    .replace(/^STATAForBusiness(?=\/|$)/, "Business")
    .replace(
      /ZeroToHero\/modules\/01-stata-foundations(?=\.html|$)/,
      "ZeroToHero/modules/01-analysis-foundations",
    );
  // The old and new paths share an origin, so saved notes remain available.
  // Preserve query strings and fragments, including deep lesson links.
  location.replace(
    "/learn/econometrics-kit/" +
      destination +
      location.search +
      location.hash,
  );
})();
