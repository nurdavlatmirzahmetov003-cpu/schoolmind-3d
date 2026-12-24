
import numpy as np
import pandas as pd
import tensorflow as tf
import joblib
from pathlib import Path

BASE = Path(__file__).resolve().parent

model = tf.keras.models.load_model(
    BASE / "student_model.keras", compile=False
)

preprocessor = joblib.load(
    BASE / "preprocessor.joblib"
)

def predict_student(student_data):
    student_data = student_data.copy()
    student_data = student_data.drop(
        columns=["G3"], errors="ignore"
    )

    processed = preprocessor.transform(student_data)

    predictions = model.predict(
        processed, verbose=0
    ).flatten()

    return np.clip(predictions, 0, 20)

if __name__ == "__main__":
    data = pd.read_csv(BASE / "test_examples.csv")
    examples = data.head(10)

    predictions = predict_student(examples)

    result = pd.DataFrame({
        "Actual": examples["G3"].to_numpy(),
        "Predicted": predictions.round(2)
    })

    print(result.to_string(index=False))
