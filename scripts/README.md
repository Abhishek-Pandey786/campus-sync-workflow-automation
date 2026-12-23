# Scripts - Utility and Automation Scripts

This directory contains helper scripts for development and data management.

## Scripts

- `seed_data.py` - demo users and 10 sample requests
- `generate_synthetic_data.py` - create the synthetic training dataset
- `train_models.py` - train five models and save them (overwrites the committed model files; run from the project root)
- `analyze_data.py` - dataset analysis

> See also: `notebooks/model_comparison.ipynb`

## Usage

Run scripts from the backend directory:

```bash
cd backend
python ../scripts/seed_data.py
```
