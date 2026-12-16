# ENERLYTICS — City Energy Consumption Analysis & Prediction System

An end-to-end Data Science and full-stack analytics project that analyzes daily electricity consumption across five simulated city zones and predicts next-day demand from zone, forecast weather, special-event flags, and calendar features.

It includes:
- A **Python Data Science & ML pipeline** (`src/`) with data generation, cleaning, EDA, visualization, Random Forest modeling, and interactive CLI prediction.
- A **Jupyter Notebook** (`notebooks/city_energy_analysis.ipynb`) walking through the full analysis and modeling workflow.
- A **FastAPI backend** (`api/main.py`) serving KPIs, zone analytics, dataset filtering/export, and live ML predictions.
- A **React + Vite dashboard** (`frontend/`) with interactive ECharts visualizations.

> **Important:** The dataset (`data/city_energy_consumption.csv`) is synthetic. It is generated for learning and demonstration, not taken from a real electricity utility or city. Any insights and model scores describe this simulation only.

---

## 1. Folder Structure

```text
Enerlytics/
├── api/
│   └── main.py                          # FastAPI backend server
├── data/
│   └── city_energy_consumption.csv      # 1,825 daily records (2025, 5 zones)
├── frontend/
│   ├── src/                             # React + Vite + Tailwind + ECharts UI
│   ├── .env.example                     # Frontend environment template
│   └── package.json                     # Frontend scripts & dependencies
├── models/
│   ├── energy_consumption_model.joblib  # Trained Random Forest pipeline
│   └── model_info.json                  # Split dates, features, & test metrics
├── notebooks/
│   ├── city_energy_analysis.ipynb       # Complete analysis & modeling notebook
│   └── city_energy_analysis.py          # Plain Python export of the notebook
├── outputs/
│   └── plots/
│       ├── monthly_energy_trends.png
│       ├── feature_correlation_heatmap.png
│       ├── event_vs_non_event_consumption.png
│       └── average_consumption_by_zone.png
├── scripts/
│   └── dev.mjs                          # Runs FastAPI backend + Vite frontend together
├── src/
│   ├── config.py                        # Shared paths, seed, and schema constants
│   ├── generate_data.py                 # Synthetic dataset generator
│   ├── preprocessing.py                 # Cleaning, validation, & calendar features
│   ├── analysis.py                      # Zone, monthly, event, & correlation summaries
│   ├── visualization.py                 # Matplotlib/Seaborn-style saved plots
│   ├── train_model.py                   # Chronological 80/20 Random Forest training
│   ├── predict.py                       # Interactive CLI next-day predictor
│   └── main.py                          # End-to-end Python pipeline runner
├── .gitignore
├── package.json                         # Root scripts (`npm run dev`, etc.)
└── requirements.txt                     # Python dependencies
```

---

## 2. Quick Setup (From Scratch)

### Prerequisites
- **Python 3.10+**
- **Node.js 18+** and **npm**

### Step 1: Clone the repository
```powershell
git clone https://github.com/YOUR-USERNAME/Enerlytics.git
cd Enerlytics
```

### Step 2: Set up the Python environment
```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```
> If PowerShell blocks virtual-environment activation, you can run `.venv\Scripts\python.exe` directly or activate from Command Prompt using `.venv\Scripts\activate.bat`.

### Step 3: Set up the Frontend
```powershell
npm --prefix frontend install
Copy-Item frontend\.env.example frontend\.env
```
`frontend/.env` configures the backend URL (`VITE_API_BASE_URL=http://127.0.0.1:8000`).

### Step 4: (Optional) Generate data & train the model
The repository already includes `data/city_energy_consumption.csv` and trained artifacts in `models/`. To regenerate everything from scratch:
```powershell
python -m src.main
```

---

## 3. Running the Web Application (Backend + Frontend)

From the **project root** (`Enerlytics/`), run a single command to start both the FastAPI backend and the React/Vite frontend at the same time:

```powershell
npm run dev
```

This launches:
- **FastAPI Backend:** `http://127.0.0.1:8000` (API docs at `http://127.0.0.1:8000/docs`)
- **React + Vite Frontend:** `http://localhost:5173` (or the next available port printed in the terminal)

### Other available root npm scripts
| Command | Description |
|---|---|
| `npm run dev` | Start both FastAPI backend and Vite frontend concurrently |
| `npm run dev:api` | Start only the FastAPI backend |
| `npm run dev:frontend` | Start only the Vite frontend |
| `npm run build` | Build the frontend for production (`frontend/dist/`) |
| `npm run lint` | Run `oxlint` on the frontend |

---

## 4. How to Generate or Load the Dataset

The supplied dataset at `data/city_energy_consumption.csv` contains **365 dates × 5 zones = 1,825 daily records** for the year 2025 (`ZONE_01` to `ZONE_05`).

### Load the dataset in Python
`src/preprocessing.py` provides `load_and_clean_data()` to load `data/city_energy_consumption.csv`, validate required columns, remove duplicates, impute missing values, and enforce valid ranges:
```python
from src.config import DATA_PATH
from src.preprocessing import load_and_clean_data

df = load_and_clean_data(DATA_PATH)
```

### Regenerate the synthetic dataset
From the project root (with `.venv` activated):
```powershell
python -m src.generate_data
```
To generate a different year or random seed:
```powershell
python -m src.generate_data --year 2024 --seed 42
```
> Running `src.generate_data` overwrites `data/city_energy_consumption.csv` by default.

### Data Dictionary
| Column | Description |
|---|---|
| `Date` | Daily date of the simulated reading |
| `ZoneID` | Simulated city-zone identifier (`ZONE_01`–`ZONE_05`) |
| `AvgTemperature` | Average daily temperature in °C |
| `Humidity` | Relative humidity percentage (0–100) |
| `SpecialEvent` | `0` = no special event; `1` = special event |
| `EnergyConsumption (kWh)` | Simulated total daily consumption for the zone, in kWh |

---

## 5. How to Run the Python Pipeline & CLI Predictor

Run the complete pipeline (loads/cleans data, prints summaries, generates plots in `outputs/plots/`, trains the Random Forest model, evaluates on the test split, and saves `models/energy_consumption_model.joblib` & `models/model_info.json`):
```powershell
python -m src.main
```

Or run individual steps:
```powershell
python -m src.generate_data   # Generate synthetic CSV
python -m src.train_model     # Train & evaluate Random Forest model
python -m src.predict         # Interactive CLI next-day prediction
```
> Run `python -m src.predict` only after the model has been trained. It prompts for zone, tomorrow's average temperature, humidity, and special-event flag, derives tomorrow's calendar features, and predicts consumption.

---

## 6. How to Run the Jupyter Notebook

1. Activate your virtual environment (`.venv`).
2. From the project root, start Jupyter:
   ```powershell
   jupyter notebook
   ```
3. Open `notebooks/city_energy_analysis.ipynb`.
4. Select the project's `.venv` Python environment as the kernel.
5. Run all cells from top to bottom to load/clean the dataset, inspect exploratory statistics, generate the four charts, train/evaluate the Random Forest model with a chronological 80/20 split, and run a sample prediction.

A plain Python export of the notebook is also available at `notebooks/city_energy_analysis.py`.

---

## 7. Key Insights Found from the Analysis

Using the supplied synthetic dataset (`year=2025`, `seed=42`):

- **Highest-consuming zone:** `ZONE_03` averages about **2,203.51 kWh/day**.
- **Lowest-consuming zone:** `ZONE_05` averages about **1,128.56 kWh/day**.
- **Monthly seasonality:** Average consumption across all zones peaks in **June** (about **1,766.82 kWh per zone-day**) and reaches its lowest point in **January** (about **1,519.93 kWh per zone-day**).
- **Special event impact:** Event days average about **1,778.92 kWh**, compared with **1,617.47 kWh** on non-event days (roughly **10% higher** in this simulation).
- **Feature correlations with `EnergyConsumption (kWh)`:**
  - `AvgTemperature`: **+0.228** (positive association)
  - `SpecialEvent`: **+0.089** (positive association)
  - `Humidity`: **-0.068** (weak negative association)
- **Model evaluation (Random Forest, chronological 80/20 split):**
  - Training set: **1,460 rows** (through `2025-10-19`)
  - Test set: **365 rows** (from `2025-10-20` onward)
  - **MAE:** **38.24 kWh**
  - **RMSE:** **52.06 kWh**
  - **R²:** **0.9834**

> Because the data is synthetic, these patterns reflect the simulation parameters rather than real-world utility measurements.

---

## 8. FastAPI Endpoints Reference

The backend (`api/main.py`) exposes:
- `GET /api/summary` — City-wide KPIs, model MAE/RMSE/R², and recent records
- `GET /api/zones` — Zone-level metrics, daily series, and monthly breakdown
- `GET /api/analytics/monthly` — Month-wise consumption trends across zones
- `GET /api/analytics/correlation` — Weather/event/consumption correlation matrix
- `GET /api/analytics/events` — Event vs non-event consumption comparison
- `GET /api/analytics/model-performance` — Actual vs predicted test-split evaluation
- `GET /api/dataset` & `GET /api/dataset/export` — Filtered dataset & CSV export
- `POST /api/predict` — Live demand inference from `models/energy_consumption_model.joblib`

---

## 9. Limitations & Future Improvements

- The data is simulated and does not represent real grid conditions.
- Forecasting assumes tomorrow's weather and event flag are known or provided as forecast inputs.
- Only one year (2025) of simulated history is included; multi-year real utility data would support stronger temporal validation.
- Future enhancements could compare Linear Regression, Random Forest, and gradient-boosting models, add lagged consumption features, and use rolling time-series cross-validation.
