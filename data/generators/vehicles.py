"""Generate reproducible vehicle records from a catalogue of model profiles."""
from __future__ import annotations
import random
import re

# make, model, year range, fuel types, engine variants, power kW range,
# displacement cc range, weight kg range, transmissions
PROFILES = [
("Renault","Clio",(2014,2023),["petrol","diesel"],["0.9 TCe","1.0 TCe","1.2 16V","1.5 dCi"],(55,96),(898,1461),(1000,1300),["manual","automatic"]),
("Renault","Megane",(2014,2022),["petrol","diesel"],["1.2 TCe","1.3 TCe","1.5 dCi","1.6 dCi"],(81,121),(1197,1598),(1200,1550),["manual","automatic"]),
("Renault","Captur",(2014,2023),["petrol","diesel"],["0.9 TCe","1.3 TCe","1.5 dCi"],(66,113),(898,1461),(1150,1450),["manual","automatic"]),
("Renault","Symbol",(2013,2020),["petrol","diesel"],["1.2 16V","1.5 dCi"],(55,66),(1149,1461),(950,1150),["manual"]),
("Renault","Kangoo",(2013,2022),["petrol","diesel"],["1.5 dCi","1.6 16V"],(55,85),(1461,1598),(1300,1650),["manual"]),
("Peugeot","208",(2014,2023),["petrol","diesel"],["1.2 PureTech","1.5 BlueHDi","1.6 BlueHDi"],(55,96),(1199,1560),(950,1250),["manual","automatic"]),
("Peugeot","308",(2014,2022),["petrol","diesel"],["1.2 PureTech","1.5 BlueHDi","1.6 THP"],(68,132),(1199,1598),(1150,1500),["manual","automatic"]),
("Peugeot","2008",(2014,2023),["petrol","diesel"],["1.2 PureTech","1.5 BlueHDi"],(60,96),(1199,1499),(1100,1400),["manual","automatic"]),
("Peugeot","301",(2013,2022),["petrol","diesel"],["1.2 VTi","1.6 HDi"],(53,85),(1199,1560),(1050,1250),["manual"]),
("Peugeot","Partner",(2013,2022),["petrol","diesel"],["1.6 HDi","1.6 BlueHDi"],(55,88),(1560,1560),(1350,1650),["manual"]),
("Volkswagen","Golf",(2013,2023),["petrol","diesel"],["1.0 TSI","1.4 TSI","1.6 TDI","2.0 TDI"],(63,110),(999,1968),(1200,1550),["manual","automatic"]),
("Volkswagen","Polo",(2014,2023),["petrol","diesel"],["1.0 MPI","1.0 TSI","1.4 TDI"],(44,85),(999,1422),(950,1250),["manual","automatic"]),
("Volkswagen","Passat",(2013,2022),["petrol","diesel"],["1.4 TSI","1.8 TSI","2.0 TDI"],(90,140),(1395,1968),(1400,1750),["manual","automatic"]),
("Volkswagen","Tiguan",(2014,2023),["petrol","diesel"],["1.4 TSI","2.0 TDI"],(92,132),(1395,1968),(1450,1850),["manual","automatic"]),
("Volkswagen","T-Roc",(2018,2023),["petrol","diesel"],["1.0 TSI","1.5 TSI","2.0 TDI"],(85,110),(999,1968),(1250,1600),["manual","automatic"]),
("Toyota","Corolla",(2014,2023),["petrol","diesel","hybrid"],["1.6 Valvematic","1.8 Hybrid","1.4 D-4D"],(66,103),(1364,1798),(1250,1600),["manual","automatic","cvt"]),
("Toyota","Yaris",(2014,2023),["petrol","hybrid","diesel"],["1.0 VVT-i","1.5 Hybrid","1.4 D-4D"],(51,85),(998,1497),(900,1250),["manual","automatic","cvt"]),
("Toyota","Auris",(2013,2018),["petrol","diesel","hybrid"],["1.6 Valvematic","1.4 D-4D","1.8 Hybrid"],(66,100),(1364,1798),(1200,1500),["manual","automatic","cvt"]),
("Toyota","RAV4",(2013,2023),["petrol","diesel","hybrid"],["2.0 Valvematic","2.2 D-4D","2.5 Hybrid"],(91,160),(1987,2494),(1500,1900),["manual","automatic","cvt"]),
("Toyota","Aygo",(2014,2022),["petrol"],["1.0 VVT-i"],(51,53),(998,998),(840,950),["manual","automatic"]),
("Hyundai","Grand i10",(2014,2023),["petrol"],["1.0 MPI","1.2 MPI"],(48,61),(998,1197),(900,1100),["manual","automatic"]),
("Suzuki","Celerio",(2015,2021),["petrol"],["1.0 K10B"],(50,50),(998,998),(800,950),["manual","automatic"]),
("Hyundai","i20",(2015,2023),["petrol","diesel"],["1.2 MPI","1.0 T-GDi","1.4 CRDi"],(55,88),(1197,1396),(1000,1300),["manual","automatic"]),
("Hyundai","i30",(2014,2022),["petrol","diesel"],["1.4 MPI","1.0 T-GDi","1.6 CRDi"],(73,100),(998,1582),(1200,1550),["manual","automatic"]),
("Hyundai","Tucson",(2015,2023),["petrol","diesel","hybrid"],["1.6 GDi","1.6 CRDi","2.0 CRDi"],(85,132),(1591,1995),(1450,1800),["manual","automatic"]),
("Hyundai","Accent",(2013,2019),["petrol","diesel"],["1.4 MPI","1.6 MPI","1.6 CRDi"],(74,94),(1396,1582),(1050,1300),["manual","automatic"]),
("Kia","Picanto",(2014,2023),["petrol"],["1.0 MPI","1.2 MPI"],(49,62),(998,1248),(900,1100),["manual","automatic"]),
("Kia","Rio",(2015,2023),["petrol","diesel"],["1.2 MPI","1.0 T-GDi","1.4 CRDi"],(62,88),(1197,1396),(1000,1300),["manual","automatic"]),
("Kia","Sportage",(2015,2023),["petrol","diesel","hybrid"],["1.6 GDi","1.6 CRDi","2.0 CRDi"],(97,132),(1591,1995),(1450,1850),["manual","automatic"]),
("Ford","Fiesta",(2014,2022),["petrol","diesel"],["1.0 EcoBoost","1.25 Duratec","1.5 TDCi"],(55,92),(998,1499),(1000,1300),["manual","automatic"]),
("Ford","Focus",(2014,2022),["petrol","diesel"],["1.0 EcoBoost","1.5 EcoBoost","1.5 TDCi"],(74,134),(999,1499),(1200,1600),["manual","automatic"]),
("Ford","Kuga",(2013,2022),["petrol","diesel","hybrid"],["1.5 EcoBoost","2.0 TDCi","2.5 Hybrid"],(88,140),(1498,1997),(1500,1850),["manual","automatic"]),
("Fiat","Tipo",(2016,2023),["petrol","diesel"],["1.4 Fire","1.6 E.torQ","1.6 Multijet"],(70,88),(1368,1598),(1150,1450),["manual","automatic"]),
("Fiat","Panda",(2013,2022),["petrol","diesel","lpg"],["1.2 Fire","0.9 TwinAir","1.3 Multijet"],(51,63),(875,1248),(900,1150),["manual"]),
("Fiat","500",(2013,2022),["petrol","diesel"],["1.2 Fire","0.9 TwinAir","1.3 Multijet"],(51,63),(875,1248),(900,1100),["manual","automatic"]),
("Dacia","Sandero",(2015,2023),["petrol","diesel","lpg"],["1.0 SCe","0.9 TCe","1.5 dCi"],(54,74),(898,1461),(950,1250),["manual"]),
("Dacia","Duster",(2015,2023),["petrol","diesel","lpg"],["1.2 TCe","1.3 TCe","1.5 dCi"],(77,110),(1197,1461),(1250,1650),["manual","automatic"]),
("Dacia","Logan",(2013,2023),["petrol","diesel","lpg"],["1.0 SCe","1.2 16V","1.5 dCi"],(54,66),(999,1461),(950,1250),["manual"]),
("Dacia","Dokker",(2013,2022),["petrol","diesel"],["1.6 MPI","1.5 dCi"],(61,81),(1461,1598),(1250,1600),["manual"]),
("Nissan","Micra",(2015,2022),["petrol","diesel"],["1.0 IG-T","0.9 IG-T","1.5 dCi"],(52,74),(898,1461),(950,1250),["manual","automatic"]),
("Nissan","Qashqai",(2014,2023),["petrol","diesel"],["1.2 DIG-T","1.3 DIG-T","1.5 dCi"],(81,116),(1197,1598),(1300,1650),["manual","automatic"]),
("Nissan","Juke",(2014,2022),["petrol","diesel"],["1.2 DIG-T","1.6 DIG-T","1.5 dCi"],(81,140),(1197,1598),(1150,1450),["manual","automatic"]),
("Citroen","C3",(2015,2023),["petrol","diesel"],["1.2 PureTech","1.5 BlueHDi"],(50,81),(1199,1499),(1000,1300),["manual","automatic"]),
("Citroen","C4",(2014,2022),["petrol","diesel"],["1.2 PureTech","1.6 BlueHDi"],(73,96),(1199,1560),(1200,1500),["manual","automatic"]),
("Opel","Corsa",(2015,2023),["petrol","diesel"],["1.2","1.4","1.5 Diesel"],(55,96),(1199,1499),(1000,1300),["manual","automatic"]),
("Opel","Astra",(2014,2022),["petrol","diesel"],["1.4 Turbo","1.6 CDTi"],(74,110),(1364,1598),(1200,1550),["manual","automatic"]),
("Opel","Mokka",(2014,2022),["petrol","diesel"],["1.4 Turbo","1.6 CDTi"],(81,103),(1364,1598),(1300,1550),["manual","automatic"]),
("BMW","3 Series",(2013,2022),["petrol","diesel","hybrid"],["318i","320i","318d","320d"],(100,140),(1496,1995),(1400,1750),["manual","automatic"]),
("BMW","5 Series",(2013,2022),["petrol","diesel","hybrid"],["520i","530i","520d","530d"],(135,185),(1995,2993),(1550,1950),["manual","automatic"]),
("Mercedes-Benz","A-Class",(2013,2023),["petrol","diesel"],["A180","A200","A200d"],(90,120),(1332,1950),(1300,1650),["manual","automatic"]),
("Mercedes-Benz","C-Class",(2013,2022),["petrol","diesel","hybrid"],["C180","C200","C220d"],(115,150),(1497,2143),(1450,1800),["manual","automatic"]),
("Audi","A3",(2013,2023),["petrol","diesel"],["1.4 TFSI","1.5 TFSI","2.0 TDI"],(81,110),(1395,1968),(1200,1550),["manual","automatic"]),
("Audi","A4",(2013,2022),["petrol","diesel"],["1.4 TFSI","2.0 TFSI","2.0 TDI"],(110,140),(1395,1984),(1400,1750),["manual","automatic"]),
("Honda","Civic",(2013,2022),["petrol","diesel"],["1.0 VTEC Turbo","1.5 VTEC Turbo","1.6 i-DTEC"],(88,134),(999,1597),(1200,1500),["manual","automatic"]),
("Honda","CR-V",(2013,2022),["petrol","diesel","hybrid"],["1.5 VTEC Turbo","1.6 i-DTEC","2.0 Hybrid"],(88,135),(1498,1997),(1500,1850),["manual","automatic","cvt"]),
("Mazda","3",(2014,2022),["petrol","diesel"],["2.0 Skyactiv-G","1.5 Skyactiv-D"],(77,121),(1496,1998),(1200,1550),["manual","automatic"]),
("Mazda","CX-5",(2013,2023),["petrol","diesel"],["2.0 Skyactiv-G","2.2 Skyactiv-D"],(110,140),(1998,2191),(1450,1800),["manual","automatic"]),
("Suzuki","Swift",(2014,2023),["petrol","hybrid"],["1.2 Dualjet","1.0 Boosterjet"],(66,82),(998,1242),(900,1150),["manual","automatic"]),
("Suzuki","Vitara",(2015,2023),["petrol","diesel","hybrid"],["1.4 Boosterjet","1.6 VVT","1.6 DDiS"],(88,95),(1373,1598),(1100,1400),["manual","automatic"]),
("Seat","Ibiza",(2014,2023),["petrol","diesel"],["1.0 TSI","1.2 TSI","1.6 TDI"],(55,85),(999,1598),(1000,1300),["manual","automatic"]),
("Seat","Leon",(2013,2022),["petrol","diesel"],["1.4 TSI","1.5 TSI","2.0 TDI"],(81,110),(1395,1968),(1200,1550),["manual","automatic"]),
("Skoda","Octavia",(2013,2023),["petrol","diesel"],["1.4 TSI","1.5 TSI","2.0 TDI"],(81,110),(1395,1968),(1250,1600),["manual","automatic"]),
("Chevrolet","Aveo",(2013,2020),["petrol","diesel"],["1.2","1.4","1.3 Diesel"],(55,74),(1248,1399),(1000,1300),["manual","automatic"]),
("Mitsubishi","ASX",(2013,2022),["petrol","diesel"],["1.6 MIVEC","1.8 DI-D"],(86,110),(1590,1798),(1250,1550),["manual","automatic"]),
("Jeep","Renegade",(2015,2023),["petrol","diesel"],["1.0 T-GDi","1.3 T-GDi","1.6 Multijet"],(88,110),(999,1598),(1300,1650),["manual","automatic"]),
]

VIN_ALPHABET = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789"

def _fuel_for_engine(engine: str) -> str:
    normalized = engine.lower()
    if "hybrid" in normalized:
        return "hybrid"
    if any(marker in normalized for marker in (
        "dci", "bluehdi", "hdi", "tdi", "d-4d", "crdi", "tdci",
        "cdti", "multijet", "diesel", "ddi", "di-d",
    )) or normalized.endswith("d"):
        return "diesel"
    return "petrol"


def _displacement_for_engine(engine: str, bounds: tuple[int, int], rng: random.Random) -> int:
    """Use the engine's stated capacity when present, bounded by its model profile."""
    match = re.match(r"(\d)\.(\d)", engine)
    if match:
        stated_cc = int(match.group(1)) * 1000 + int(match.group(2)) * 100
        return min(max(stated_cc, bounds[0]), bounds[1])
    return rng.randint(*bounds)


def _vehicle_type_for_model(model: str) -> str:
    m = model.lower()
    if any(k in m for k in ("captur", "2008", "tiguan", "t-roc", "rav4", "tucson", "sportage", "kuga", "duster", "qashqai", "juke", "mokka", "cr-v", "cx-5", "vitara", "asx", "renegade")):
        return "SUV"
    if any(k in m for k in ("kangoo", "partner", "dokker")):
        return "Van"
    if any(k in m for k in ("symbol", "passat", "corolla", "accent", "tipo", "logan", "series", "c-class", "a4", "octavia")):
        return "Sedan"
    return "Hatchback"


def generate_vehicles(count: int = 500, seed: int = 42) -> list[dict]:
    """Return count vehicle rows. Same seed yields the same records."""
    if count < 1:
        raise ValueError("count must be at least 1")
    rng = random.Random(seed)
    used_vins: set[str] = set()
    rows = []
    for i in range(1, count + 1):
        make, model, years, fuels, engines, powers, displacements, weights, transmissions = rng.choice(PROFILES)
        year = rng.randint(*years)
        age = max(1, 2026 - year)
        annual_km = rng.randint(7000, 24000)
        mileage = max(1500, age * annual_km + rng.randint(-8000, 12000))
        engine_type = rng.choice(engines)
        engine_fuel = _fuel_for_engine(engine_type)
        if engine_fuel in fuels:
            fuel_type = engine_fuel
        elif "lpg" in fuels and engine_fuel == "petrol" and rng.random() < 0.12:
            fuel_type = "lpg"
        else:
            fuel_type = engine_fuel
        vin = "SIM" + ''.join(rng.choice(VIN_ALPHABET) for _ in range(14))
        while vin in used_vins:
            vin = "SIM" + ''.join(rng.choice(VIN_ALPHABET) for _ in range(14))
        used_vins.add(vin)
        plate_series = 120 + (year - 2010) * 9 + (i % 7)
        plate_number = f"{plate_series} TU {rng.randint(1000, 9999)}"
        rows.append({
            "vehicle_id": f"VEH-{i:05d}", "vin": vin, "plate_number": plate_number,
            "make": make, "model": model, "year": year,
            "vehicle_type": _vehicle_type_for_model(model),
            "fuel_type": fuel_type, "engine_type": engine_type,
            "transmission": rng.choice(transmissions), "mileage_km": mileage,
            "power_kw": round(rng.uniform(*powers), 1),
            "displacement_cc": _displacement_for_engine(engine_type, displacements, rng),
            "weight_kg": round(rng.uniform(*weights), 1),
        })
    return rows
