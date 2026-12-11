"""Compare one known tensor operation on available devices after your paper prediction."""

import torch


def main() -> None:
    values = torch.tensor([2.0, 4.0], dtype=torch.float32, device="cpu")
    cpu_result = values.square().sum()
    print(f"cpu sum of squares = {cpu_result.item():g}")
    if not torch.cuda.is_available():
        print("CUDA comparison skipped: this PyTorch environment has no available CUDA device.")
        return

    # Keep inputs and operation identical. Copy the scalar back before comparing results.
    gpu_values = values.to("cuda")
    gpu_result = gpu_values.square().sum()
    torch.testing.assert_close(gpu_result.cpu(), cpu_result)
    print(f"{gpu_result.device} sum of squares = {gpu_result.item():g} ({torch.cuda.get_device_name()})")


if __name__ == "__main__":
    main()
