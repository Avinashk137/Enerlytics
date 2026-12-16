"""Run the complete data generation, analysis, visualization, and ML workflow."""
from src.analysis import print_analysis_summary
from src.config import DATA_PATH, DEFAULT_YEAR
from src.generate_data import generate_synthetic_dataset
from src.preprocessing import load_and_clean_data
from src.train_model import train_and_evaluate
from src.visualization import create_visualizations


def main() -> None:
    if not DATA_PATH.exists():
        generate_synthetic_dataset(year=DEFAULT_YEAR)

    df = load_and_clean_data(DATA_PATH)
    print(f"\nLoaded {len(df):,} clean records from {DATA_PATH.name}.")
    print_analysis_summary(df)

    print("\nCreating visualizations...")
    for path in create_visualizations(df):
        print(f"Saved: {path}")

    print("\nTraining the prediction model...")
    train_and_evaluate(DATA_PATH)
    print("\nWorkflow completed. Run `python -m src.predict` for the interactive prediction.")


if __name__ == "__main__":
    main()
