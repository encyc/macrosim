def test_package_exposes_version() -> None:
    import macrosim

    assert macrosim.__version__ == "0.1.0"
    assert macrosim.__all__ == ["__version__"]
