// Airline callsigns start with the airline's three-letter ICAO code, so
// "AIC101" is Air India. OpenSky doesn't send the name itself. This list
// covers large airlines; anything else simply shows no name.
const AIRLINES = {
  AAL: "American Airlines", AAR: "Asiana Airlines", ACA: "Air Canada",
  AEE: "Aegean Airlines", AFR: "Air France", AHY: "Azerbaijan Airlines",
  AIC: "Air India",
  AMX: "Aeroméxico", ANA: "All Nippon Airways", ANZ: "Air New Zealand",
  ASA: "Alaska Airlines", AUA: "Austrian Airlines", AVA: "Avianca",
  AXB: "Air India Express", AZU: "Azul", BAW: "British Airways",
  BEL: "Brussels Airlines", CAL: "China Airlines", CCA: "Air China",
  CES: "China Eastern Airlines", CPA: "Cathay Pacific", CSN: "China Southern Airlines",
  CTN: "Croatia Airlines", DAL: "Delta Air Lines", DHK: "DHL Air UK",
  DLH: "Lufthansa", EIN: "Aer Lingus", EJU: "easyJet Europe",
  ELY: "El Al", ETD: "Etihad Airways", ETH: "Ethiopian Airlines",
  EVA: "EVA Air", EWG: "Eurowings", EXS: "Jet2",
  EZS: "easyJet Switzerland", EZY: "easyJet", FDB: "flydubai",
  FDX: "FedEx Express", FFT: "Frontier Airlines", FIN: "Finnair",
  GIA: "Garuda Indonesia", GLO: "GOL", GTI: "Atlas Air",
  HVN: "Vietnam Airlines", IBE: "Iberia", ICE: "Icelandair",
  IGO: "IndiGo", JAL: "Japan Airlines", JBU: "JetBlue",
  JST: "Jetstar", KAL: "Korean Air", KLM: "KLM",
  KQA: "Kenya Airways", LAN: "LATAM Airlines", LOT: "LOT Polish Airlines",
  MAS: "Malaysia Airlines", MSR: "EgyptAir", NKS: "Spirit Airlines",
  OMA: "Oman Air", PAL: "Philippine Airlines", PGT: "Pegasus Airlines",
  PIA: "Pakistan International Airlines", QFA: "Qantas", QTR: "Qatar Airways",
  RAM: "Royal Air Maroc", RJA: "Royal Jordanian", ROT: "TAROM",
  RPA: "Republic Airways", RYR: "Ryanair", SAS: "Scandinavian Airlines",
  SEJ: "SpiceJet", SIA: "Singapore Airlines", SKW: "SkyWest Airlines",
  SVA: "Saudia", SWA: "Southwest Airlines", SWR: "Swiss",
  TAM: "LATAM Brasil", TAP: "TAP Air Portugal", THA: "Thai Airways",
  THY: "Turkish Airlines", TRA: "Transavia", UAE: "Emirates",
  UAL: "United Airlines", UPS: "UPS Airlines", VIR: "Virgin Atlantic",
  VLG: "Vueling", VOI: "Volaris", WJA: "WestJet", WZZ: "Wizz Air",
  ABY: "Air Arabia", AEA: "Air Europa", AFL: "Aeroflot",
  AIQ: "Thai AirAsia", AKJ: "Akasa Air", ANE: "Air Nostrum",
  APJ: "Peach", ARG: "Aerolíneas Argentinas", ASL: "Air Serbia",
  AXM: "AirAsia", BTI: "airBaltic", CEB: "Cebu Pacific",
  CFG: "Condor", CHH: "Hainan Airlines", CMP: "Copa Airlines",
  CRK: "Hong Kong Airlines", CSZ: "Shenzhen Airlines", CXA: "Xiamen Airlines",
  DAH: "Air Algérie", EFW: "BA Euroflyer", HKE: "HK Express",
  HOP: "Air France Hop", ITY: "ITA Airways", JJA: "Jeju Air",
  KLC: "KLM Cityhopper", NOZ: "Norwegian", NSZ: "Norwegian Air Sweden",
  OCN: "Discover Airlines", QLK: "QantasLink", SEH: "Sky Express",
  SKY: "Skymark Airlines", SXS: "SunExpress", TGW: "Scoot",
  TKJ: "AJet", TLM: "Thai Lion Air", TOM: "TUI Airways",
  TVF: "Transavia France", TVJ: "Thai VietJet Air", VIV: "Viva",
  VJC: "VietJet Air", VOE: "Volotea", VOZ: "Virgin Australia",
  WMT: "Wizz Air Malta", WUK: "Wizz Air UK",
};

export function airlineName(callsign) {
  // A digit must follow, so private registrations don't match by accident.
  const code = callsign?.match(/^([A-Z]{3})\d/)?.[1];
  return AIRLINES[code] ?? null;
}
